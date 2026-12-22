import {it,expect} from "vitest";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
it("preserves dynamic Albanian form names and types",()=>{
 const spec=androidForms("Krijo aplikacion Android me faqe Libra (Titulli, Autori, Kopje:numër) dhe Huazime (Lexuesi, Libri, Afati:datë)");
 expect(spec.pages.map(p=>p.title)).toEqual(["Libra","Huazime"]);
 expect(spec.pages.map(p=>p.fields.map(f=>f.type))).toEqual([["text","text","number"],["text","text","date"]]);
 expect(androidForms("Krijo aplikacion Android për hotel")).toBeNull();
 for(const bad of ["X(a,a)","X(a:code)","X(a) dhe x(b)","X(a) dhe pagesa"])
 expect(()=>androidForms("Krijo aplikacion Android me faqe "+bad)).toThrow();
});
