// Original vehicle profiles; dimensions and performance are illustrative game tuning,
// not manufacturer specifications or measured road-test data.
export const VEHICLES={
 matiz:{id:'matiz',name:'Daewoo Matiz',version:'M150',kind:'hatchback',dims:[1.52,3.50,1.50],wheelbase:2.34,radius:.285,accel:2.65,maxSpeed:37,brake:6.4,grip:5.25,gears:[22,42,68,98,137],eye:1.49,roll:.027,spokes:6,spokeColor:'#a8b1b5',wheelCenters:[.15,.84,.81,.105]},
 nexia:{id:'nexia',name:'Daewoo Nexia',version:'N150',kind:'sedan',dims:[1.69,4.49,1.39],wheelbase:2.52,radius:.30,accel:3.65,maxSpeed:45,brake:7,grip:5.65,gears:[27,49,77,110,162],eye:1.45,roll:.021,spokes:8,spokeColor:'#aeb9c3',wheelCenters:[.18,.79,.84,.083]},
 lexus:{id:'lexus',name:'Lexus RX 350',version:'2017',kind:'suv',dims:[1.90,4.89,1.72],wheelbase:2.79,radius:.365,accel:5.10,maxSpeed:54,brake:7.5,grip:5.8,gears:[28,49,72,96,123,152,178,195],eye:1.80,roll:.023,spokes:10,spokeColor:'#b9c5c7',wheelCenters:[.20,.79,.81,.086]},
 palisade:{id:'palisade',name:'Hyundai Palisade',version:'2021',kind:'suv',dims:[1.98,4.98,1.75],wheelbase:2.90,radius:.38,accel:4.30,maxSpeed:51,brake:7.25,grip:5.45,gears:[26,47,70,94,118,145,168,184],eye:1.89,roll:.032,spokes:10,spokeColor:'#c1c8ca',wheelCenters:[.21,.79,.82,.084]}
};
export const VEHICLE_IDS=Object.keys(VEHICLES);
export const getVehicle=id=>VEHICLES[id]||VEHICLES.nexia;
export const bodySize=p=>[p.dims[0]/2+.075,p.dims[1]/2+.07];
export function transmission(speed,gas,profile){
 const km=Math.abs(speed)*3.6;
 if(speed<-.4)return {gear:'R',rpm:850+km*95};
 if(km<.7)return {gear:'P',rpm:gas?2200:850};
 let index=profile.gears.findIndex(k=>km<k);if(index<0)index=profile.gears.length-1;
 const low=index?profile.gears[index-1]:0,high=profile.gears[index];
 return {gear:'D'+(index+1),rpm:Math.min(5700,1050+Math.max(0,km-low)/(high-low)*3100+(gas?680:0))};
}
export function suspension(profile,previous,steer,speed,accel,dt,time,offRoad=false){
 const factor=Math.min(1,Math.abs(speed)/15),targetRoll=-steer*factor*profile.roll,targetPitch=Math.max(-.026,Math.min(.026,-accel*.004)),targetBounce=(offRoad?.025:.006)*factor*Math.sin(time*(offRoad?17:13));
 const k=1-Math.exp(-dt*9);return {roll:previous.roll+(targetRoll-previous.roll)*k,pitch:previous.pitch+(targetPitch-previous.pitch)*k,bounce:previous.bounce+(targetBounce-previous.bounce)*k};
}
