import {describe,it,expect} from "vitest";
import {calculateFormula as calc,previewCalculationAutomation as preview} from "../../src/xsus-app-build-engine/architecture/calculation-intelligence.js";
const lit=value=>({kind:"literal",value});
const op=(operator,a,b)=>({kind:"operation",operator,args:[a,b]});
const field=name=>({kind:"field",name});
describe("V6.5 calculation intelligence",()=>{
 it.each([["add",25],["subtract",15],["multiply",100],["divide",4],["min",5],["max",20],["percent",1]])("calculates %s",(operator,result)=>expect(calc(op(operator,lit(20),lit(5)),{})).toBe(result));
 it("combines fields and nested formulas",()=>expect(calc(op("subtract",op("multiply",field("price"),field("quantity")),lit(5)),{price:10,quantity:3})).toBe(25));
 it("rejects division by zero",()=>expect(()=>calc(op("divide",lit(1),lit(0)),{})).toThrow());
 it("rejects overflow",()=>expect(()=>calc(op("multiply",lit(Number.MAX_VALUE),lit(2)),{})).toThrow());
 it("rejects missing field",()=>expect(()=>calc(field("price"),{})).toThrow());
 it("rejects numeric coercion",()=>expect(()=>calc(field("price"),{price:"10"})).toThrow());
 it("rejects arbitrary operators",()=>expect(()=>calc(op("eval",lit(1),lit(2)),{})).toThrow());
 it("rejects excessive nesting",()=>{let x=lit(1);for(let i=0;i<18;i++)x=op("add",x,lit(1));expect(()=>calc(x,{})).toThrow();});
 it("does not invoke getters",()=>expect(()=>calc(field("price"),{get price(){throw Error("getter");}})).toThrow("Invalid numeric field"));
 const rules=[{id:"activeRule",effect:"allow",conditions:[{field:"active",operator:"eq",value:true}]}];
 it("previews permitted automation",()=>expect(preview({rules,expression:lit(5),record:{active:true}})).toMatchObject({allowed:true,result:5,executed:false,persisted:false,financialPrecisionVerified:false}));
 it("does not evaluate denied formula",()=>expect(preview({rules,expression:null,record:{active:false}})).toMatchObject({allowed:false,result:null}));
});
