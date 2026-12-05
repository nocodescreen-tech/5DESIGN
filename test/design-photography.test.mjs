import assert from 'node:assert/strict';
import test from 'node:test';
import {buildPhotographyDirection} from '../public/modules/design-photography.mjs';
import {designIRSchema,schemaIssues} from '../public/modules/design-ir-schema.mjs';

function make(context){
 const result=buildPhotographyDirection(context);
 for(const key of ['photography','lighting','materials']){
  assert.deepEqual(schemaIssues(result[key],designIRSchema.properties[key]),[],key);
 }
 return result;
}

test('localized photo profiles differ meaningfully across greeting, ceremony, venue and product',()=>{
 const greeting=make({kind:'greeting',command:'weekendflyer'});
 assert.deepEqual([greeting.photography.framing,greeting.photography.expression,greeting.lighting.type],['full','spontaneous-joy','daylight']);
 const ceremony=make({kind:'event',command:'awardsflyer'});
 assert.equal(ceremony.photography.focalLengthMm,85);
 assert.equal(ceremony.lighting.softness,.84);
 const venue=make({kind:'event',command:'concertflyer'});
 assert.deepEqual([venue.lighting.type,venue.photography.aperture,venue.photography.angle],['low-key',2.8,'low']);
 const food=make({kind:'commercial',command:'restaurantflyer'});
 assert.deepEqual([food.photography.subject,food.photography.pose,food.photography.angle,food.photography.aperture],['product','product-static','high',8]);
 assert.equal(food.materials.some(x=>x.type==='skin'),false);
 assert.equal(ceremony.photography.wardrobe,'');
 assert.deepEqual(ceremony.photography.accessories,[]);
});

test('explicit photo mode and appearance take priority over the category profile',()=>{
 const ir=make({kind:'greeting',command:'weekendflyer',state:{photo:'product-hero',photoDirection:{subject:'person',focalLengthMm:100,aperture:11},materials:[{type:'metal',roughness:.26,reflection:.6}],lightingDirection:{type:'hard-directional',position:{x:.86,y:.2},temperatureK:4900,rim:.70}}});
 assert.deepEqual([ir.photography.subject,ir.photography.focalLengthMm,ir.photography.aperture],['product',100,11]);
 assert.deepEqual(ir.materials,[{type:'metal',roughness:.26,reflection:.6}]);
 assert.equal(ir.lighting.position.x,.86);
 assert.equal(ir.lighting.rim,.70);
});

test('typography-only and preserve-photo do not invent a capture or mutate user photo instructions',()=>{
 const overrides={subject:'person',pose:'relaxed-motion',expression:'spontaneous-joy',focalLengthMm:111,wardrobe:'Veste bleue',accessories:['Bob']};
 const noPhoto=make({kind:'event',command:'nightclubflyer',state:{photo:'typography-only',photoDirection:overrides}});
 assert.deepEqual([noPhoto.photography.mode,noPhoto.photography.subject,noPhoto.photography.pose,noPhoto.photography.skinTexture],['none','visual-symbol','not-applicable','not-applicable']);
 for(const type of ['skin','hair','fabric'])assert.equal(noPhoto.materials.some(x=>x.type===type),false);
 const preserve=make({kind:'event',command:'nightclubflyer',state:{photo:'preserve-uploaded-photo',photoDirection:overrides}});
 assert.deepEqual([preserve.photography.mode,preserve.photography.edgeTreatment,preserve.photography.wardrobe,preserve.photography.expression],['preserve','natural','','not-applicable']);
 assert.notEqual(preserve.photography.focalLengthMm,111);
 assert.deepEqual(preserve.photography.accessories,[]);
});

test('unsafe bounds do not leak into schema and finish is independent of the source palette',()=>{
 const ir=make({kind:'greeting',tone:'light',palette:[{hex:'#130011',role:'background'}],state:{photoDirection:{focalLengthMm:NaN,aperture:99,wardrobe:'Carte marine',accessories:[' Sac ','Sac',3]},lightingDirection:{temperatureK:12000,position:{x:-1,y:.2},fill:4},overlays:['torn-paper']}});
 assert.equal(ir.photography.focalLengthMm,50);
 assert.equal(ir.photography.aperture,4);
 assert.deepEqual(ir.photography.accessories,['Sac']);
 assert.equal(ir.lighting.type,'soft-directional-studio');
 assert.equal(ir.lighting.position.y,.2);
 assert.ok(ir.lighting.position.x>=0);
 assert.ok(ir.materials.some(x=>x.type==='paper'));
});
