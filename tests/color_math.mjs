import assert from "node:assert/strict";
import { base, parseLook, styles, themes } from "../src/looks.ts";
import { colorPatch, fromHex, toHex, displayColor } from "../src/colorMath.ts";

for (const color of ["#000000", "#ffffff", "#123456", "#fea07280", "#33445500", "#efe2c374"]) {
  assert.equal(toHex(fromHex(color)),color);
}
for (const [i, rgb] of ["ff0000","ffff00","00ff00","00ffff","0000ff","ff00ff"].entries()) {
  const hsv = {h:i*60,s:1,v:1,a:1};
  assert.equal(toHex(hsv),"#"+rgb);
  assert.deepEqual(fromHex("#"+rgb),hsv);
}
assert.equal(fromHex("#777777",300).h,300);
const legacy={...base,scoreBackground:"#ffccee",scoreText:"#4c3344"};
for (const key of ["sideBackground","sideText","sideIcon","buttonColor","scoreStaff"]) delete legacy[key];
const migrated = parseLook(legacy);
assert.deepEqual(migrated,{...base,...legacy});
assert.equal(displayColor(migrated,"scoreStaff"),"#4c334452");
const custom = parseLook({...migrated,scoreStaff:"#73b89d88",sideText:"#44446688"});
assert.equal(styles(custom)["--scoreStaff"],"#73b89d88");
assert.deepEqual(colorPatch(custom,"scoreStaff",null),{scoreStaff:""});
assert.deepEqual(colorPatch(themes[2],"ink",null),{ink:themes[2].ink});
assert.deepEqual(colorPatch(custom,"mine",fromHex("#ffbbcc80")),{mine:"#ffbbcc",transparent:50});
assert.deepEqual(colorPatch(custom,"other",fromHex("#ddffee00")),{other:"#ddffee",hisTransparent:0});
for (const bad of ["#1234567","pink","url(x)","#xyzxyz00"]) {
  assert.throws(()=>parseLook({...base,sideBackground:bad}));
}
console.log("HSV round trips, alpha, legacy looks, reset and validation passed");
