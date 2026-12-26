from fontTools.ttLib import TTFont
from fontTools import subset
import pathlib,hashlib,base64,json,argparse
parser=argparse.ArgumentParser(description='Rebuild renamed SIL OFL V7 Latin WOFF2 subsets from authorized original font files')
parser.add_argument('source',type=pathlib.Path,help='directory containing upstream font folders and OFL.txt')
parser.add_argument('--output',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]/'typefaces')
args=parser.parse_args();root=args.source;out=args.output;out.mkdir(parents=True,exist_ok=True)
families={
 'editorial':('lora','Lora','XSUS Editorial',[400,700]),
 'display':('playfair-display','PlayfairDisplay','XSUS Display',[400,700]),
 'interface':('inter','Inter','XSUS Interface',[400,700]),
 'rounded':('nunito','Nunito','XSUS Rounded',[400,700]),
 'grotesk':('space-grotesk','SpaceGrotesk','XSUS Grotesk',[400,700]),
 'humanist':('dm-sans','DMSans','XSUS Humanist',[400,700]),
 'mono':('dm-mono','DMMono','XSUS Mono',[400]),
}
required='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ëËçÇéÉèÈêÊàÀâÂîÎïÏôÔûÛùÙüÜœŒæÆÿŸ€'
coverage='U+0020-007E,U+00A0-00FF,U+0100-017F,U+2010-2027,U+2030,U+2039,U+203A,U+20AC,U+2122,U+2190-2199,U+2212'
for key,(folder,stem,alias,weights) in families.items():
 license=(root/folder/'OFL.txt').read_text(encoding='utf-8-sig').replace('\r\n','\n').strip()
 assert 'SIL OPEN FONT LICENSE' in license.upper()
 for weight in weights:
  style='Regular' if weight==400 else 'Bold'
  src=root/folder/f'{stem}_{weight}{style}.ttf'
  font=TTFont(src,recalcTimestamp=False)
  sourceHash=hashlib.sha256(src.read_bytes()).hexdigest()
  options=subset.Options()
  options.flavor='woff2'
  options.name_IDs=[0,1,2,3,4,5,6,8,9,10,11,12,13,14,16,17,21,22,25]
  options.name_legacy=False
  options.hinting=False
  options.layout_features=['kern','mark','mkmk','liga','clig','calt']
  options.name_languages=['*']
  sub=subset.Subsetter(options=options)
  sub.populate(unicodes=subset.parse_unicodes(coverage));sub.subset(font)
  # Renamed derivative, including typographic and postscript names. Retain
  # all copyright and license metadata; include complete OFL in name ID 13.
  nt=font['name']
  replacements={1:alias,2:style,3:alias+' '+style+' Latin subset 1.0',4:alias+' '+style,6:alias.replace(' ','')+'-'+style,13:license,14:'https://openfontlicense.org/',16:alias,17:style,21:alias,22:style,25:alias.replace(' ','')}
  for idx,value in replacements.items():
   nt.removeNames(nameID=idx)
   for platform,enc,lang in [(3,1,0x409),(1,0,0)]:
    try:nt.setName(value,idx,platform,enc,lang)
    except UnicodeEncodeError:pass
  # OFL license text contains copyright names and occasionally Unicode;
  # Windows Unicode metadata carries it independently of Mac encoding.
  assert all(ord(c) in font.getBestCmap() for c in required), (key,weight,[c for c in required if ord(c) not in font.getBestCmap()])
  font.flavor='woff2';tmp=out/f'{key}-{weight}.woff2';font.save(tmp);raw=tmp.read_bytes();tmp.unlink()
  data={'id':f'{key}-{weight}','family':alias,'weight':weight,'sourceFamily':font['name'].getDebugName(1), 'sourceFile':src.name,'sourceSHA256':sourceHash,'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'license':license,'data':base64.b64encode(raw).decode('ascii')}
  # sourceFamily is the original upstream lineage, not the renamed derivative.
  data['sourceFamily']=stem
  (out/f'{key}-{weight}.mjs').write_text('export default Object.freeze('+json.dumps(data,ensure_ascii=True,separators=(',',':'))+');\n')
  print(data['id'],len(raw),data['sha256'][:12])
