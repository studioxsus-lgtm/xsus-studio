// @vitest-environment jsdom
import {it, expect} from "vitest";
import {generateWorkerStaticPreview} from "../../services/src/build-worker/static-preview-build.js";
import {generateAndroidGradleProject} from "../../services/src/build-worker/android-gradle-generator.js";

it("preserves a restaurant cart and its confirmed total across reloads", () => {
  const {files} = generateWorkerStaticPreview({name:"[XSUS restaurant orders] Restorant"});
  const source = path => files.find(file=>file.path===path).content;
  function open() {
    document.body.innerHTML = new DOMParser().parseFromString(source("index.html"),"text/html").body.innerHTML;
    new Function(source("main.js"))();
  }
  const click = selector => document.querySelector(selector).click();
  localStorage.clear(); open();
  click('[aria-label="Shto Margherita"]'); click('[aria-label="Shto Tiramisu"]');
  open(); click('[data-page="cart"]');
  expect(document.querySelector("#total").textContent).toBe("Totali: 13.00 €");
  click('[aria-label="Hiq një Tiramisu"]');
  click('#confirm');
  expect(document.querySelector("#history").hidden).toBe(false);
  open(); click('[data-page="history"]');
  expect(document.querySelector("#orders").textContent).toBe("Margherita × 1 · 8.50 €");
  click('[data-page="cart"]'); expect(document.querySelector('#confirm').disabled).toBe(true);
  localStorage.clear();
});

it("builds the restaurant from its own menu and local order store", () => {
  const input={applicationId:"com.xsus.restaurant",displayName:"Restorant"};
  const files=generateAndroidGradleProject(input,{profile:"restaurant_orders",navigation:"bottom_bar"});
  const screen=files.find(file=>file.path.endsWith("/AppScreen.kt")).content;
  expect(screen).toContain("restaurant-v1.json");
  expect(screen).toContain('"Margherita"');
  for(const marker of ['if (!json.has("menu")) return defaults','if (json.has("clients"))','createConfirmDeviceCredentialIntent','ActivityResultContracts.GetContent()', 'state.cart[i] == 0', 'guest = name','put("clients",JSONArray(state.clients))']) expect(screen).toContain(marker);
  expect(files.some(file=>file.path.endsWith("/TaskStore.kt"))).toBe(false);
  expect(()=>generateAndroidGradleProject(input,{profile:"restaurant_orders",navigation:"single_screen"})).toThrow();
});

it("keeps local reservations through checkout, rejects overlaps and releases cancelled tables",()=>{
  const {files}=generateWorkerStaticPreview({name:"[XSUS restaurant orders] Restorant"});
  const source=path=>files.find(f=>f.path===path).content;
  const get=id=>document.getElementById(id);
  function open(){
    document.body.innerHTML=new DOMParser().parseFromString(source("index.html"),"text/html").body.innerHTML;
    new Function(source("main.js"))();
    document.querySelector('[data-page="bookings"]').click();
  }
  function book(party,time){
    get("guest").value="<img src=x>";
    get("party").value=String(party);
    get("when").value="2099-01-01T"+time;
    get("booking").dispatchEvent(new Event("submit",{cancelable:true}));
  }
  localStorage.clear();
  const key="xsus-restaurant-v1:"+location.pathname;
  localStorage.setItem(key,JSON.stringify({cart:[1,0,0,0],orders:["Old"]}));
  open();
  book(7,"18:00");book(6,"18:00");book(5,"19:29");
  expect(get("schedule").querySelectorAll("article")).toHaveLength(1);
  expect(get("schedule").querySelector("img")).toBeNull();
  book(6,"19:30");book(2,"18:10");book(3,"18:20");
  get("confirm").click();open();
  expect(get("orders").textContent).toContain("Old");
  expect(get("orders").textContent).toContain("8.50");
  expect(get("schedule").querySelectorAll("article")).toHaveLength(4);
  get("schedule").querySelector("button").click();open();
  expect(get("schedule").querySelectorAll("article")).toHaveLength(3);
  book(6,"18:00");
  expect(get("schedule").querySelectorAll("article")).toHaveLength(4);
  localStorage.setItem(key,"broken");open();
  expect(get("reserve").disabled).toBe(true);
  expect(localStorage.getItem(key)).toBe("broken");
  localStorage.clear();
});

it("emits a variable menu, isolated cart filtering and atomic checkout with long cent totals",()=>{
  const files=generateAndroidGradleProject({applicationId:"com.xsus.restaurant.catalog",displayName:"XSUS Restorant Pro"},{profile:"restaurant_orders",navigation:"bottom_bar"});
  const screen=files.find(f=>f.path.endsWith("/AppScreen.kt")).content;
  for(const marker of ["entries.length() in 1..100","cart = state.cart + 0","if (page == 1) state.cart[i] > 0","value = d.value + d.cents.toLong() * cart[i]","save(state.checkout())",'put("confirmed",state.confirmed)','json.optLong("confirmed")','put("category",it.category)',"FilterChip("]) expect(screen).toContain(marker);
  expect(screen).not.toContain("entries.length() == defaults.size");
});
