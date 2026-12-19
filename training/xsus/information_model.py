"""One-use information acquisition over a fixed hidden hypothesis."""
from fractions import Fraction as F
from collections import defaultdict
from formalization_model import require, digest
from probabilistic_model import exact
from planning_model import Work, WorkLimit, integer, ident
from belief_model import compile_input, predict, ERRORS, LIMIT, MAX_NODES


def parse(m):
    states,p,decisions,questions=compile_input(m)
    for _,rows in questions.values():
        require(all(i==j for i,row in enumerate(rows) for _,j,_ in row),
                'Questions must preserve the hidden state')
    return states,p,decisions,questions


def metrics(states,p,decisions):
    values={k:sum(x*y for x,y in zip(p,v)) for k,v in decisions.items()}
    now=max(values.values())
    perfect=sum(q*max(v[i] for v in decisions.values()) for i,q in enumerate(p))
    return now,perfect,dict(belief=dict(zip(states,map(str,p))),stopValue=str(now),
        bestDecisions=[k for k,v in values.items() if v==now],
        perfectInformationGain=str(perfect-now),impurity=str(1-sum(x*x for x in p)))


def infer(m,work):
    states,prior,decisions,questions=parse(m)
    nodes=[]

    def visit(p,remaining,b,t):
        work.charge()
        if len(nodes)>=MAX_NODES:
            raise WorkLimit('node limit')
        index=len(nodes)
        nodes.append(None)
        now,perfect,node=metrics(states,p,decisions)
        options={}
        for name in remaining:
            cost,rows=questions[name]
            if cost>b or not t:
                continue
            gross=adaptive=impurity=F(0)
            edges={}
            for signal,(prob,post) in predict(p,rows,work).items():
                child,value=visit(post,tuple(k for k in remaining if k!=name),b-cost,t-1)
                gross+=prob*F(nodes[child]['stopValue'])
                adaptive+=prob*value
                impurity+=prob*F(nodes[child]['impurity'])
                edges[signal]=dict(child=child,probability=str(prob))
            options[name]=dict(answers=edges,informationGain=str(gross-now),
                oneStepNetGain=str(gross-now-cost),adaptiveNetGain=str(adaptive-cost-now),
                impurityReduction=str(F(node['impurity'])-impurity))
        best=max([F(0)]+[F(o['adaptiveNetGain']) for o in options.values()])
        winners=([*node['bestDecisions']] if best==0 else [])+[
            k for k,o in options.items() if F(o['adaptiveNetGain'])==best]
        node.update(questions=options,remainingBudget=b,remainingSteps=t,
                    optimalChoices=winners,selected=winners[0],value=str(now+best))
        nodes[index]=node
        return index,now+best

    visit(prior,tuple(questions),m['budget'],m['horizon'])
    return dict(schema='xsus-information-v1',inputSha256=digest(m),nodes=nodes)


def verify(m,cert,budget=LIMIT):
    """Reconstruct unnormalized path masses and compare all net utilities."""
    try:
        integer(budget,0,LIMIT)
        work=Work(budget)
        states,prior,decisions,questions=parse(m)
        require(type(cert) is dict and set(cert)=={'schema','inputSha256','nodes'}
                and cert['schema']=='xsus-information-v1' and cert['inputSha256']==digest(m),'identity')
        nodes=cert['nodes']
        require(type(nodes) is list and 1<=len(nodes)<=MAX_NODES,'size')
        cursor=0

        def check(mass,used,b,t):
            nonlocal cursor
            work.charge()
            require(cursor<len(nodes),'missing node')
            actual=nodes[cursor]
            cursor+=1
            total=sum(mass)
            pay={d:sum(mass[i]*v[i] for i in range(len(states))) for d,v in decisions.items()}
            stop=max(pay.values())
            perfect=sum(max(mass[i]*v[i] for v in decisions.values()) for i in range(len(states)))
            # Pairwise disagreement mass equals total times Gini impurity.
            uncertainty=sum(x*(total-x) for x in mass)/total
            opts={}
            scores=dict(pay)
            for name,(cost,rows) in questions.items():
                if name in used or cost>b or t==0:
                    continue
                groups=defaultdict(lambda:[F(0)]*len(states))
                for i,row in enumerate(rows):
                    work.charge(len(row))
                    for z,_,q in row:
                        if mass[i]:
                            groups[z][i]+=mass[i]*q
                require(sum(map(sum,groups.values()))==total,'mass')
                immediate=future=residual=F(0)
                answers={}
                for z,path in sorted(groups.items()):
                    answers[z]=dict(child=cursor,probability=str(sum(path)/total))
                    base,opt,unc=check(path,used|{name},b-cost,t-1)
                    immediate+=base
                    future+=opt
                    residual+=unc
                require(stop<=immediate<=future<=perfect and residual<=uncertainty,'bounds')
                scores[name]=future-cost*total
                opts[name]=dict(answers=answers,informationGain=str((immediate-stop)/total),
                    oneStepNetGain=str((immediate-stop)/total-cost),
                    adaptiveNetGain=str((scores[name]-stop)/total),
                    impurityReduction=str((uncertainty-residual)/total))
            optimum=max(scores.values())
            winners=[k for k,v in scores.items() if v==optimum]
            expected=dict(belief={s:str(mass[i]/total) for i,s in enumerate(states)},
                stopValue=str(stop/total),bestDecisions=[k for k,v in pay.items() if v==stop],
                perfectInformationGain=str((perfect-stop)/total),impurity=str(uncertainty/total),
                questions=opts,remainingBudget=b,remainingSteps=t,optimalChoices=winners,
                selected=winners[0],value=str(optimum/total))
            require(exact(actual,expected),'node')
            return stop,optimum,uncertainty

        check(prior,set(),m['budget'],m['horizon'])
        return cursor==len(nodes)
    except ERRORS:
        return False


def reason(m,inference_budget=LIMIT,verification_budget=LIMIT):
    flags=dict(experimental=True,actionsExecuted=False,productionReady=False,sourceTruthVerified=False)
    try:
        integer(inference_budget,0,LIMIT)
        cert=infer(m,Work(inference_budget))
        if not verify(m,cert,verification_budget):
            return dict(flags,decision='abstain',reason='verification-failed-or-budget')
        root=cert['nodes'][0]
        return dict(flags,decision='ask' if root['selected'] in root['questions'] else 'stop',
                    selected=root['selected'],expectedNetUtility=root['value'],certificate=cert)
    except WorkLimit:
        return dict(flags,decision='abstain',reason='inference-limit')
    except ERRORS:
        return dict(flags,decision='abstain',reason='invalid-model-or-budget')


def follow(m,cert,history):
    require(verify(m,cert),'invalid certificate')
    require(type(history) is list and len(history)<=m['horizon'],'history')
    node=cert['nodes'][0]
    for item in history:
        require(type(item) is list and len(item)==2,'question/answer pair')
        q,z=map(ident,item)
        require(q==node['selected'] and q in node['questions'],'unexpected question')
        edges=node['questions'][q]['answers']
        require(z in edges,'impossible answer')
        node=cert['nodes'][edges[z]['child']]
    return node
