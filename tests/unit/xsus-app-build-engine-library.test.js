import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
it("applies the ledger only to the matching Albanian library schema",()=>{
 const profile="forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)";
 const screen=dynamicScreen("com.xsus.test",profile);
 expect(screen).toContain("Konfirmo kthimin");
 expect(screen).toContain("free(book,loans)<=0");
 expect(screen).toContain("copies<active(loans,v[0])");
 expect(dynamicScreen("com.xsus.test",profile.replace("Libri","Kodi"))).not.toContain("Konfirmo kthimin");
});
