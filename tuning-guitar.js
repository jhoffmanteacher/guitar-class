/*! Built from tools/tuning-guitar/guitar.src.js (npm run build there). Never edit this file by hand.
   Holds three.js 0.188.0 (MIT, Copyright three.js authors) and the WebXR generic hand model:

MIT License

Copyright (c) 2019 Amazon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished
to do so, subject to the following conditions:

The above copyright notice and this permission notice (including the next
paragraph) shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS
OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF
OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
   Source: edb57ba69101ad3a */
var TuningGuitar=(()=>{var xl=Object.defineProperty;var Tf=Object.getOwnPropertyDescriptor;var Af=Object.getOwnPropertyNames;var wf=Object.prototype.hasOwnProperty;var Ef=(s,e)=>{for(var t in e)xl(s,t,{get:e[t],enumerable:!0})},Rf=(s,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of Af(e))!wf.call(s,i)&&i!==t&&xl(s,i,{get:()=>e[i],enumerable:!(n=Tf(e,i))||n.enumerable});return s};var Cf=s=>Rf(xl({},"__esModule",{value:!0}),s);var _y={};Ef(_y,{create:()=>gy});var kh=0,hc=1,Gh=2;var Wi=1,Hh=2,Ds=3,Wn=0,jt=1,xn=2,Xi=0,Us=1,dc=2,fc=3,pc=4,Vh=5;var qi=100,Wh=101,Xh=102,qh=103,Yh=104,Kh=200,Zh=201,Jh=202,$h=203,mc=204,gc=205,jh=206,Qh=207,ed=208,td=209,nd=210,id=211,sd=212,rd=213,ad=214,Va=0,Wa=1,Xa=2,hs=3,qa=4,Ya=5,Ka=6,Za=7,_c=0,od=1,ld=2,Xn=0,xc=1,yc=2,vc=3,Mc=4,Sc=5,bc=6,Tc=7,Kl="attached",cd="detached",Ac=300,fi=301,Ai=302,qr=303,Yr=304,Bn=1e3,fn=1001,ds=1002,yt=1003,Fs=1004;var Kr=1005;var Dt=1006,yo=1007;var qn=1008;var rn=1009,wc=1010,Ec=1011,Os=1012,vo=1013,In=1014,Qt=1015,Pn=1016,Mo=1017,So=1018,Yi=1020,Rc=35902,Cc=35899,Ic=1021,Pc=1022,yn=1023,zn=1026,Yn=1027,bo=1028,To=1029,wi=1030,Ao=1031;var wo=1033,Zr=33776,Jr=33777,$r=33778,jr=33779,Eo=35840,Ro=35841,Co=35842,Io=35843,Po=36196,Lo=37492,No=37496,Do=37488,Uo=37489,Qr=37490,Fo=37491,Oo=37808,Bo=37809,zo=37810,ko=37811,Go=37812,Ho=37813,Vo=37814,Wo=37815,Xo=37816,qo=37817,Yo=37818,Ko=37819,Zo=37820,Jo=37821,$o=36492,jo=36494,Qo=36495,el=36283,tl=36284,ea=36285,nl=36286;var Ui=2300,Fi=2301,Ga=2302,Zl=2303,Jl=2400,$l=2401,jl=2402,ud=2500;var Lc=0,ta=1,Bs=2,hd=3200;var il=0,dd=1,pi="",Rt="srgb",Zt="srgb-linear",cr="linear",dt="srgb";var Ha=7680;var fd=519,pd=512,md=513,gd=514,Nc=515,_d=516,xd=517,Dc=518,Uc=519,Fc=35044;var Oc="300 es",pn=2e3,fs=2001;function If(s){for(let e=s.length-1;e>=0;--e)if(s[e]>=65535)return!0;return!1}var Pf={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Pf.Float16Array=Float16Array);function Lf(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function ps(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function yd(){let s=ps("canvas");return s.style.display="block",s}var Vu={},ms=null;function ur(...s){let e="THREE."+s.shift();ms?ms("log",e,...s):console.log(e,...s)}function vd(s){let e=s[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=s[1];t&&t.isStackTrace?s[0]+=" "+t.getLocation():s[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return s}function De(...s){s=vd(s);let e="THREE."+s.shift();if(ms)ms("warn",e,...s);else{let t=s[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...s)}}function He(...s){s=vd(s);let e="THREE."+s.shift();if(ms)ms("error",e,...s);else{let t=s[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...s)}}function mn(...s){let e=s.join(" ");e in Vu||(Vu[e]=!0,De(...s))}function Md(s,e,t){return new Promise(function(n,i){function r(){switch(s.clientWaitSync(e,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:i();break;case s.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}var Sd={[Va]:Va,[Xa]:Ka,[qa]:qa,[hs]:Ya,[Wa]:Wa,[Ka]:Xa,[Za]:Za,[Ya]:hs},kn=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let i=n[e];if(i!==void 0){let r=i.indexOf(t);r!==-1&&i.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let i=n.slice(0);for(let r=0,a=i.length;r<a;r++)i[r].call(this,e);e.target=null}}},Wt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Wu=1234567,rr=Math.PI/180,Oi=180/Math.PI;function Ln(){let s=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Wt[s&255]+Wt[s>>8&255]+Wt[s>>16&255]+Wt[s>>24&255]+"-"+Wt[e&255]+Wt[e>>8&255]+"-"+Wt[e>>16&15|64]+Wt[e>>24&255]+"-"+Wt[t&63|128]+Wt[t>>8&255]+"-"+Wt[t>>16&255]+Wt[t>>24&255]+Wt[n&255]+Wt[n>>8&255]+Wt[n>>16&255]+Wt[n>>24&255]).toLowerCase()}function je(s,e,t){return Math.max(e,Math.min(t,s))}function Bc(s,e){return(s%e+e)%e}function Nf(s,e,t,n,i){return n+(s-e)*(i-n)/(t-e)}function Df(s,e,t){return s!==e?(t-s)/(e-s):0}function ar(s,e,t){return(1-t)*s+t*e}function Uf(s,e,t,n){return ar(s,e,1-Math.exp(-t*n))}function Ff(s,e=1){return e-Math.abs(Bc(s,e*2)-e)}function Of(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*(3-2*s))}function Bf(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*s*(s*(s*6-15)+10))}function zf(s,e){return s+Math.floor(Math.random()*(e-s+1))}function kf(s,e){return s+Math.random()*(e-s)}function Gf(s){return s*(.5-Math.random())}function Hf(s){s!==void 0&&(Wu=s);let e=Wu+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function Vf(s){return s*rr}function Wf(s){return s*Oi}function Xf(s){return s>0&&Number.isInteger(s)&&2**Math.round(Math.log2(s))===s}function qf(s){return Math.pow(2,Math.ceil(Math.log2(s)))}function na(s){return Math.pow(2,Math.floor(Math.log2(s)))}function Yf(s,e,t,n,i){let r=Math.cos,a=Math.sin,o=r(t/2),l=a(t/2),c=r((e+n)/2),u=a((e+n)/2),h=r((e-n)/2),d=a((e-n)/2),f=r((n-e)/2),g=a((n-e)/2);switch(i){case"XYX":s.set(o*u,l*h,l*d,o*c);break;case"YZY":s.set(l*d,o*u,l*h,o*c);break;case"ZXZ":s.set(l*h,l*d,o*u,o*c);break;case"XZX":s.set(o*u,l*g,l*f,o*c);break;case"YXY":s.set(l*f,o*u,l*g,o*c);break;case"ZYZ":s.set(l*g,l*f,o*u,o*c);break;default:De("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+i)}}function sl(s){switch(s.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function zc(s,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return s;let t=sl(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(s/t,-1)}function kc(s,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return s;let t=sl(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(s*t)}var rl={DEG2RAD:rr,RAD2DEG:Oi,generateUUID:Ln,clamp:je,euclideanModulo:Bc,mapLinear:Nf,inverseLerp:Df,lerp:ar,damp:Uf,pingpong:Ff,smoothstep:Of,smootherstep:Bf,randInt:zf,randFloat:kf,randFloatSpread:Gf,seededRandom:Hf,degToRad:Vf,radToDeg:Wf,isPowerOfTwo:Xf,ceilPowerOfTwo:qf,floorPowerOfTwo:na,setQuaternionFromProperEuler:Yf,normalize:kc,denormalize:zc},le=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(je(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(je(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),i=Math.sin(t),r=this.x-e.x,a=this.y-e.y;return this.x=r*n-a*i+e.x,this.y=r*i+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Pt=class{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,r,a,o){let l=n[i+0],c=n[i+1],u=n[i+2],h=n[i+3],d=r[a+0],f=r[a+1],g=r[a+2],x=r[a+3];if(h!==x||l!==d||c!==f||u!==g){let p=l*d+c*f+u*g+h*x;p<0&&(d=-d,f=-f,g=-g,x=-x,p=-p);let m=1-o;if(p<.9995){let b=Math.acos(p),E=Math.sin(b);m=Math.sin(m*b)/E,o=Math.sin(o*b)/E,l=l*m+d*o,c=c*m+f*o,u=u*m+g*o,h=h*m+x*o}else{l=l*m+d*o,c=c*m+f*o,u=u*m+g*o,h=h*m+x*o;let b=1/Math.sqrt(l*l+c*c+u*u+h*h);l*=b,c*=b,u*=b,h*=b}}e[t]=l,e[t+1]=c,e[t+2]=u,e[t+3]=h}static multiplyQuaternionsFlat(e,t,n,i,r,a){let o=n[i],l=n[i+1],c=n[i+2],u=n[i+3],h=r[a],d=r[a+1],f=r[a+2],g=r[a+3];return e[t]=o*g+u*h+l*f-c*d,e[t+1]=l*g+u*d+c*h-o*f,e[t+2]=c*g+u*f+o*d-l*h,e[t+3]=u*g-o*h-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,i=e._y,r=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(n/2),u=o(i/2),h=o(r/2),d=l(n/2),f=l(i/2),g=l(r/2);switch(a){case"XYZ":this._x=d*u*h+c*f*g,this._y=c*f*h-d*u*g,this._z=c*u*g+d*f*h,this._w=c*u*h-d*f*g;break;case"YXZ":this._x=d*u*h+c*f*g,this._y=c*f*h-d*u*g,this._z=c*u*g-d*f*h,this._w=c*u*h+d*f*g;break;case"ZXY":this._x=d*u*h-c*f*g,this._y=c*f*h+d*u*g,this._z=c*u*g+d*f*h,this._w=c*u*h-d*f*g;break;case"ZYX":this._x=d*u*h-c*f*g,this._y=c*f*h+d*u*g,this._z=c*u*g-d*f*h,this._w=c*u*h+d*f*g;break;case"YZX":this._x=d*u*h+c*f*g,this._y=c*f*h+d*u*g,this._z=c*u*g-d*f*h,this._w=c*u*h-d*f*g;break;case"XZY":this._x=d*u*h-c*f*g,this._y=c*f*h-d*u*g,this._z=c*u*g+d*f*h,this._w=c*u*h+d*f*g;break;default:De("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],i=t[4],r=t[8],a=t[1],o=t[5],l=t[9],c=t[2],u=t[6],h=t[10],d=n+o+h;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(u-l)*f,this._y=(r-c)*f,this._z=(a-i)*f}else if(n>o&&n>h){let f=2*Math.sqrt(1+n-o-h);this._w=(u-l)/f,this._x=.25*f,this._y=(i+a)/f,this._z=(r+c)/f}else if(o>h){let f=2*Math.sqrt(1+o-n-h);this._w=(r-c)/f,this._x=(i+a)/f,this._y=.25*f,this._z=(l+u)/f}else{let f=2*Math.sqrt(1+h-n-o);this._w=(a-i)/f,this._x=(r+c)/f,this._y=(l+u)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(je(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,i=e._y,r=e._z,a=e._w,o=t._x,l=t._y,c=t._z,u=t._w;return this._x=n*u+a*o+i*c-r*l,this._y=i*u+a*l+r*o-n*c,this._z=r*u+a*c+n*l-i*o,this._w=a*u-n*o-i*l-r*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,i=e._y,r=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,i=-i,r=-r,a=-a,o=-o);let l=1-t;if(o<.9995){let c=Math.acos(o),u=Math.sin(c);l=Math.sin(l*c)/u,t=Math.sin(t*c)/u,this._x=this._x*l+n*t,this._y=this._y*l+i*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this._onChangeCallback()}else this._x=this._x*l+n*t,this._y=this._y*l+i*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},N=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Xu.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Xu.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*i,this.y=r[1]*t+r[4]*n+r[7]*i,this.z=r[2]*t+r[5]*n+r[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=e.elements,a=1/(r[3]*t+r[7]*n+r[11]*i+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*i+r[12])*a,this.y=(r[1]*t+r[5]*n+r[9]*i+r[13])*a,this.z=(r[2]*t+r[6]*n+r[10]*i+r[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,i=this.z,r=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*i-o*n),u=2*(o*t-r*i),h=2*(r*n-a*t);return this.x=t+l*c+a*h-o*u,this.y=n+l*u+o*c-r*h,this.z=i+l*h+r*u-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*i,this.y=r[1]*t+r[5]*n+r[9]*i,this.z=r[2]*t+r[6]*n+r[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this.z=je(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this.z=je(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(je(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,i=e.y,r=e.z,a=t.x,o=t.y,l=t.z;return this.x=i*l-r*o,this.y=r*a-n*l,this.z=n*o-i*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return yl.copy(this).projectOnVector(e),this.sub(yl)}reflect(e){return this.sub(yl.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(je(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},yl=new N,Xu=new Pt,Ke=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,i,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,a,o,l,c)}set(e,t,n,i,r,a,o,l,c){let u=this.elements;return u[0]=e,u[1]=i,u[2]=o,u[3]=t,u[4]=r,u[5]=l,u[6]=n,u[7]=a,u[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],u=n[4],h=n[7],d=n[2],f=n[5],g=n[8],x=i[0],p=i[3],m=i[6],b=i[1],E=i[4],S=i[7],A=i[2],M=i[5],_=i[8];return r[0]=a*x+o*b+l*A,r[3]=a*p+o*E+l*M,r[6]=a*m+o*S+l*_,r[1]=c*x+u*b+h*A,r[4]=c*p+u*E+h*M,r[7]=c*m+u*S+h*_,r[2]=d*x+f*b+g*A,r[5]=d*p+f*E+g*M,r[8]=d*m+f*S+g*_,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],u=e[8];return t*a*u-t*o*c-n*r*u+n*o*l+i*r*c-i*a*l}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],u=e[8],h=u*a-o*c,d=o*l-u*r,f=c*r-a*l,g=t*h+n*d+i*f;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return e[0]=h*x,e[1]=(i*c-u*n)*x,e[2]=(o*n-i*a)*x,e[3]=d*x,e[4]=(u*t-i*l)*x,e[5]=(i*r-o*t)*x,e[6]=f*x,e[7]=(n*l-c*t)*x,e[8]=(a*t-n*r)*x,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+e,-i*c,i*l,-i*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return mn("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(vl.makeScale(e,t)),this}rotate(e){return mn("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(vl.makeRotation(-e)),this}translate(e,t){return mn("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(vl.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},vl=new Ke,qu=new Ke().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Yu=new Ke().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Kf(){let s={enabled:!0,workingColorSpace:Zt,spaces:{},convert:function(i,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===dt&&(i.r=si(i.r),i.g=si(i.g),i.b=si(i.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(i.applyMatrix3(this.spaces[r].toXYZ),i.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===dt&&(i.r=us(i.r),i.g=us(i.g),i.b=us(i.b))),i},workingToColorSpace:function(i,r){return this.convert(i,this.workingColorSpace,r)},colorSpaceToWorking:function(i,r){return this.convert(i,r,this.workingColorSpace)},getPrimaries:function(i){return this.spaces[i].primaries},getTransfer:function(i){return i===pi?cr:this.spaces[i].transfer},getToneMappingMode:function(i){return this.spaces[i].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(i,r=this.workingColorSpace){return i.fromArray(this.spaces[r].luminanceCoefficients)},define:function(i){Object.assign(this.spaces,i)},_getMatrix:function(i,r,a){return i.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(i){return this.spaces[i].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(i=this.workingColorSpace){return this.spaces[i].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return s.define({[Zt]:{primaries:e,whitePoint:n,transfer:cr,toXYZ:qu,fromXYZ:Yu,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Rt},outputColorSpaceConfig:{drawingBufferColorSpace:Rt}},[Rt]:{primaries:e,whitePoint:n,transfer:dt,toXYZ:qu,fromXYZ:Yu,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Rt}}}),s}var tt=Kf();function si(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function us(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var Ji,Ja=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Ji===void 0&&(Ji=ps("canvas")),Ji.width=e.width,Ji.height=e.height;let i=Ji.getContext("2d");e instanceof ImageData?i.putImageData(e,0,0):i.drawImage(e,0,0,e.width,e.height),n=Ji}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=ps("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let i=n.getImageData(0,0,e.width,e.height),r=i.data;for(let a=0;a<r.length;a++)r[a]=si(r[a]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(si(t[n]/255)*255):t[n]=si(t[n]);return{data:t,width:e.width,height:e.height}}else return De("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Zf=0,gs=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Zf++}),this.uuid=Ln(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let r;if(Array.isArray(i)){r=[];for(let a=0,o=i.length;a<o;a++)i[a].isDataTexture?r.push(Ml(i[a].image)):r.push(Ml(i[a]))}else r=Ml(i);n.url=r}return t||(e.images[this.uuid]=n),n}};function Ml(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?Ja.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(De("Texture: Unable to serialize Texture."),{})}var Jf=0,Sl=new N,Ut=class s extends kn{constructor(e=s.DEFAULT_IMAGE,t=s.DEFAULT_MAPPING,n=fn,i=fn,r=Dt,a=qn,o=yn,l=rn,c=s.DEFAULT_ANISOTROPY,u=pi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Jf++}),this.uuid=Ln(),this.name="",this.source=new gs(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new le(0,0),this.repeat=new le(1,1),this.center=new le(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ke,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Sl).x}get height(){return this.source.getSize(Sl).y}get depth(){return this.source.getSize(Sl).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){De(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){De(`Texture.setValues(): property '${t}' does not exist.`);continue}i&&n&&i.isVector2&&n.isVector2||i&&n&&i.isVector3&&n.isVector3||i&&n&&i.isMatrix3&&n.isMatrix3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Ac)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Bn:e.x=e.x-Math.floor(e.x);break;case fn:e.x=e.x<0?0:1;break;case ds:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Bn:e.y=e.y-Math.floor(e.y);break;case fn:e.y=e.y<0?0:1;break;case ds:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Ut.DEFAULT_IMAGE=null;Ut.DEFAULT_MAPPING=Ac;Ut.DEFAULT_ANISOTROPY=1;var lt=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,i=1){this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*i+a[12]*r,this.y=a[1]*t+a[5]*n+a[9]*i+a[13]*r,this.z=a[2]*t+a[6]*n+a[10]*i+a[14]*r,this.w=a[3]*t+a[7]*n+a[11]*i+a[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=je(e.w,-1,1);this.w=2*Math.acos(t);let n=Math.sqrt(1-t*t);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let t,n,i,r,l=e.elements,c=l[0],u=l[4],h=l[8],d=l[1],f=l[5],g=l[9],x=l[2],p=l[6],m=l[10];if(Math.abs(u-d)<.01&&Math.abs(h-x)<.01&&Math.abs(g-p)<.01){if(Math.abs(u+d)<.1&&Math.abs(h+x)<.1&&Math.abs(g+p)<.1&&Math.abs(c+f+m-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let E=(c+1)/2,S=(f+1)/2,A=(m+1)/2,M=(u+d)/4,_=(h+x)/4,T=(g+p)/4;return E>S&&E>A?E<.01?(n=0,i=.707106781,r=.707106781):(n=Math.sqrt(E),i=M/n,r=_/n):S>A?S<.01?(n=.707106781,i=0,r=.707106781):(i=Math.sqrt(S),n=M/i,r=T/i):A<.01?(n=.707106781,i=.707106781,r=0):(r=Math.sqrt(A),n=_/r,i=T/r),this.set(n,i,r,t),this}let b=Math.sqrt((p-g)*(p-g)+(h-x)*(h-x)+(d-u)*(d-u));return Math.abs(b)<.001&&(b=1),this.x=(p-g)/b,this.y=(h-x)/b,this.z=(d-u)/b,this.w=Math.acos((c+f+m-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this.z=je(this.z,e.z,t.z),this.w=je(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this.z=je(this.z,e,t),this.w=je(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(je(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},$a=class extends kn{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Dt,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new lt(0,0,e,t),this.scissorTest=!1,this.viewport=new lt(0,0,e,t),this.textures=[];let i=n.count;for(let r=0;r<i;r++)this.textures[r]=new Ut({width:e,height:t,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Dt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=e,l.height=t,l.depth=n,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let i=this._depthTexture;this.textures.length===0&&i!==null&&i.renderTarget===this&&(i.image.width=e,i.image.height=t,i.image.depth=n),this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let i=Object.assign({},e.textures[t].image);this.textures[t].source=new gs(i)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},cn=class extends $a{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},hr=class extends Ut{constructor(e=null,t=1,n=1,i=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=yt,this.minFilter=yt,this.wrapR=fn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var ja=class extends Ut{constructor(e=null,t=1,n=1,i=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=yt,this.minFilter=yt,this.wrapR=fn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var Ye=class s{static{this.prototype.isMatrix4=!0}constructor(e,t,n,i,r,a,o,l,c,u,h,d,f,g,x,p){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,a,o,l,c,u,h,d,f,g,x,p)}set(e,t,n,i,r,a,o,l,c,u,h,d,f,g,x,p){let m=this.elements;return m[0]=e,m[4]=t,m[8]=n,m[12]=i,m[1]=r,m[5]=a,m[9]=o,m[13]=l,m[2]=c,m[6]=u,m[10]=h,m[14]=d,m[3]=f,m[7]=g,m[11]=x,m[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new s().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,i=1/$i.setFromMatrixColumn(e,0).length(),r=1/$i.setFromMatrixColumn(e,1).length(),a=1/$i.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,i=e.y,r=e.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(i),c=Math.sin(i),u=Math.cos(r),h=Math.sin(r);if(e.order==="XYZ"){let d=a*u,f=a*h,g=o*u,x=o*h;t[0]=l*u,t[4]=-l*h,t[8]=c,t[1]=f+g*c,t[5]=d-x*c,t[9]=-o*l,t[2]=x-d*c,t[6]=g+f*c,t[10]=a*l}else if(e.order==="YXZ"){let d=l*u,f=l*h,g=c*u,x=c*h;t[0]=d+x*o,t[4]=g*o-f,t[8]=a*c,t[1]=a*h,t[5]=a*u,t[9]=-o,t[2]=f*o-g,t[6]=x+d*o,t[10]=a*l}else if(e.order==="ZXY"){let d=l*u,f=l*h,g=c*u,x=c*h;t[0]=d-x*o,t[4]=-a*h,t[8]=g+f*o,t[1]=f+g*o,t[5]=a*u,t[9]=x-d*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){let d=a*u,f=a*h,g=o*u,x=o*h;t[0]=l*u,t[4]=g*c-f,t[8]=d*c+x,t[1]=l*h,t[5]=x*c+d,t[9]=f*c-g,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){let d=a*l,f=a*c,g=o*l,x=o*c;t[0]=l*u,t[4]=x-d*h,t[8]=g*h+f,t[1]=h,t[5]=a*u,t[9]=-o*u,t[2]=-c*u,t[6]=f*h+g,t[10]=d-x*h}else if(e.order==="XZY"){let d=a*l,f=a*c,g=o*l,x=o*c;t[0]=l*u,t[4]=-h,t[8]=c*u,t[1]=d*h+x,t[5]=a*u,t[9]=f*h-g,t[2]=g*h-f,t[6]=o*u,t[10]=x*h+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose($f,e,jf)}lookAt(e,t,n){let i=this.elements;return on.subVectors(e,t),on.lengthSq()===0&&(on.z=1),on.normalize(),gi.crossVectors(n,on),gi.lengthSq()===0&&(Math.abs(n.z)===1?on.x+=1e-4:on.z+=1e-4,on.normalize(),gi.crossVectors(n,on)),gi.normalize(),ca.crossVectors(on,gi),i[0]=gi.x,i[4]=ca.x,i[8]=on.x,i[1]=gi.y,i[5]=ca.y,i[9]=on.y,i[2]=gi.z,i[6]=ca.z,i[10]=on.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],u=n[1],h=n[5],d=n[9],f=n[13],g=n[2],x=n[6],p=n[10],m=n[14],b=n[3],E=n[7],S=n[11],A=n[15],M=i[0],_=i[4],T=i[8],D=i[12],C=i[1],F=i[5],k=i[9],P=i[13],B=i[2],W=i[6],Z=i[10],G=i[14],ne=i[3],X=i[7],ie=i[11],me=i[15];return r[0]=a*M+o*C+l*B+c*ne,r[4]=a*_+o*F+l*W+c*X,r[8]=a*T+o*k+l*Z+c*ie,r[12]=a*D+o*P+l*G+c*me,r[1]=u*M+h*C+d*B+f*ne,r[5]=u*_+h*F+d*W+f*X,r[9]=u*T+h*k+d*Z+f*ie,r[13]=u*D+h*P+d*G+f*me,r[2]=g*M+x*C+p*B+m*ne,r[6]=g*_+x*F+p*W+m*X,r[10]=g*T+x*k+p*Z+m*ie,r[14]=g*D+x*P+p*G+m*me,r[3]=b*M+E*C+S*B+A*ne,r[7]=b*_+E*F+S*W+A*X,r[11]=b*T+E*k+S*Z+A*ie,r[15]=b*D+E*P+S*G+A*me,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],i=e[8],r=e[12],a=e[1],o=e[5],l=e[9],c=e[13],u=e[2],h=e[6],d=e[10],f=e[14],g=e[3],x=e[7],p=e[11],m=e[15],b=l*f-c*d,E=o*f-c*h,S=o*d-l*h,A=a*f-c*u,M=a*d-l*u,_=a*h-o*u;return t*(x*b-p*E+m*S)-n*(g*b-p*A+m*M)+i*(g*E-x*A+m*_)-r*(g*S-x*M+p*_)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],i=e[8],r=e[1],a=e[5],o=e[9],l=e[2],c=e[6],u=e[10];return t*(a*u-o*c)-n*(r*u-o*l)+i*(r*c-a*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let i=this.elements;return e.isVector3?(i[12]=e.x,i[13]=e.y,i[14]=e.z):(i[12]=e,i[13]=t,i[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],u=e[8],h=e[9],d=e[10],f=e[11],g=e[12],x=e[13],p=e[14],m=e[15],b=t*o-n*a,E=t*l-i*a,S=t*c-r*a,A=n*l-i*o,M=n*c-r*o,_=i*c-r*l,T=u*x-h*g,D=u*p-d*g,C=u*m-f*g,F=h*p-d*x,k=h*m-f*x,P=d*m-f*p,B=b*P-E*k+S*F+A*C-M*D+_*T;if(B===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let W=1/B;return e[0]=(o*P-l*k+c*F)*W,e[1]=(i*k-n*P-r*F)*W,e[2]=(x*_-p*M+m*A)*W,e[3]=(d*M-h*_-f*A)*W,e[4]=(l*C-a*P-c*D)*W,e[5]=(t*P-i*C+r*D)*W,e[6]=(p*S-g*_-m*E)*W,e[7]=(u*_-d*S+f*E)*W,e[8]=(a*k-o*C+c*T)*W,e[9]=(n*C-t*k-r*T)*W,e[10]=(g*M-x*S+m*b)*W,e[11]=(h*S-u*M-f*b)*W,e[12]=(o*D-a*F-l*T)*W,e[13]=(t*F-n*D+i*T)*W,e[14]=(x*E-g*A-p*b)*W,e[15]=(u*A-h*E+d*b)*W,this}scale(e){let t=this.elements,n=e.x,i=e.y,r=e.z;return t[0]*=n,t[4]*=i,t[8]*=r,t[1]*=n,t[5]*=i,t[9]*=r,t[2]*=n,t[6]*=i,t[10]*=r,t[3]*=n,t[7]*=i,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),i=Math.sin(t),r=1-n,a=e.x,o=e.y,l=e.z,c=r*a,u=r*o;return this.set(c*a+n,c*o-i*l,c*l+i*o,0,c*o+i*l,u*o+n,u*l-i*a,0,c*l-i*o,u*l+i*a,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,r,a){return this.set(1,n,r,0,e,1,a,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){let i=this.elements,r=t._x,a=t._y,o=t._z,l=t._w,c=r+r,u=a+a,h=o+o,d=r*c,f=r*u,g=r*h,x=a*u,p=a*h,m=o*h,b=l*c,E=l*u,S=l*h,A=n.x,M=n.y,_=n.z;return i[0]=(1-(x+m))*A,i[1]=(f+S)*A,i[2]=(g-E)*A,i[3]=0,i[4]=(f-S)*M,i[5]=(1-(d+m))*M,i[6]=(p+b)*M,i[7]=0,i[8]=(g+E)*_,i[9]=(p-b)*_,i[10]=(1-(d+x))*_,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){let i=this.elements;e.x=i[12],e.y=i[13],e.z=i[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),t.identity(),this;let a=$i.set(i[0],i[1],i[2]).length(),o=$i.set(i[4],i[5],i[6]).length(),l=$i.set(i[8],i[9],i[10]).length();r<0&&(a=-a),bn.copy(this);let c=1/a,u=1/o,h=1/l;return bn.elements[0]*=c,bn.elements[1]*=c,bn.elements[2]*=c,bn.elements[4]*=u,bn.elements[5]*=u,bn.elements[6]*=u,bn.elements[8]*=h,bn.elements[9]*=h,bn.elements[10]*=h,t.setFromRotationMatrix(bn),n.x=a,n.y=o,n.z=l,this}makePerspective(e,t,n,i,r,a,o=pn,l=!1){let c=this.elements,u=2*r/(t-e),h=2*r/(n-i),d=(t+e)/(t-e),f=(n+i)/(n-i),g,x;if(l)g=r/(a-r),x=a*r/(a-r);else if(o===pn)g=-(a+r)/(a-r),x=-2*a*r/(a-r);else if(o===fs)g=-a/(a-r),x=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=u,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=h,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,i,r,a,o=pn,l=!1){let c=this.elements,u=2/(t-e),h=2/(n-i),d=-(t+e)/(t-e),f=-(n+i)/(n-i),g,x;if(l)g=1/(a-r),x=a/(a-r);else if(o===pn)g=-2/(a-r),x=-(a+r)/(a-r);else if(o===fs)g=-1/(a-r),x=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=u,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=h,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},$i=new N,bn=new Ye,$f=new N(0,0,0),jf=new N(1,1,1),gi=new N,ca=new N,on=new N,Ku=new Ye,Zu=new Pt,ri=class s{constructor(e=0,t=0,n=0,i=s.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let i=e.elements,r=i[0],a=i[4],o=i[8],l=i[1],c=i[5],u=i[9],h=i[2],d=i[6],f=i[10];switch(t){case"XYZ":this._y=Math.asin(je(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-u,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-je(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-h,r),this._z=0);break;case"ZXY":this._x=Math.asin(je(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-h,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-je(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(je(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-u,c),this._y=Math.atan2(-h,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-je(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-u,f),this._y=0);break;default:De("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return Ku.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Ku,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Zu.setFromEuler(this),this.setFromQuaternion(Zu,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};ri.DEFAULT_ORDER="XYZ";var _s=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Qf=0,Ju=new N,ji=new Pt,jn=new Ye,ua=new N,Ks=new N,ep=new N,tp=new Pt,$u=new N(1,0,0),ju=new N(0,1,0),Qu=new N(0,0,1),eh={type:"added"},np={type:"removed"},Qi={type:"childadded",child:null},bl={type:"childremoved",child:null},Tl=!0,Al=!0,Et=class s extends kn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Qf++}),this.uuid=Ln(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let e=new N,t=new ri,n=new Pt,i=new N(1,1,1);function r(){n.setFromEuler(t,!1)}function a(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Ye},normalMatrix:{value:new Ke}}),this.matrix=new Ye,this.matrixWorld=new Ye,this.matrixAutoUpdate=Tl,this.matrixWorldAutoUpdate=Al,this.matrixWorldNeedsUpdate=!1,this.layers=new _s,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return ji.setFromAxisAngle(e,t),this.quaternion.multiply(ji),this}rotateOnWorldAxis(e,t){return ji.setFromAxisAngle(e,t),this.quaternion.premultiply(ji),this}rotateX(e){return this.rotateOnAxis($u,e)}rotateY(e){return this.rotateOnAxis(ju,e)}rotateZ(e){return this.rotateOnAxis(Qu,e)}translateOnAxis(e,t){return Ju.copy(e).applyQuaternion(this.quaternion),this.position.add(Ju.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis($u,e)}translateY(e){return this.translateOnAxis(ju,e)}translateZ(e){return this.translateOnAxis(Qu,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(jn.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?ua.copy(e):ua.set(e,t,n);let i=this.parent;this.updateWorldMatrix(!0,!1),Ks.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?jn.lookAt(Ks,ua,this.up):jn.lookAt(ua,Ks,this.up),this.quaternion.setFromRotationMatrix(jn),i&&(jn.extractRotation(i.matrixWorld),ji.setFromRotationMatrix(jn),this.quaternion.premultiply(ji.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(He("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(eh),Qi.child=e,this.dispatchEvent(Qi),Qi.child=null):He("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(np),bl.child=e,this.dispatchEvent(bl),bl.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),jn.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),jn.multiply(e.parent.matrixWorld)),e.applyMatrix4(jn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(eh),Qi.child=e,this.dispatchEvent(Qi),Qi.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){let a=this.children[n].getObjectByProperty(e,t);if(a!==void 0)return a}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let i=this.children;for(let r=0,a=i.length;r<a;r++)i[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ks,e,ep),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ks,tp,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,i=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*n-r[8]*i,r[13]+=n-r[1]*t-r[5]*n-r[9]*i,r[14]+=i-r[2]*t-r[6]*n-r[10]*i}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}return n}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let i={};i.uuid=this.uuid,i.type=this.type,i.name=this.name,i.castShadow=this.castShadow,i.receiveShadow=this.receiveShadow,i.visible=this.visible,i.frustumCulled=this.frustumCulled,i.renderOrder=this.renderOrder,i.static=this.static,i.matrixAutoUpdate=this.matrixAutoUpdate,i.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.pivot!==null&&(i.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(i.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(i.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(i.count=this.count),this.isInstancedMesh&&(i.type="InstancedMesh",i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(i.morphTexture=this.morphTexture.toJSON(e))),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),i.instanceInfo=this._instanceInfo.map(o=>({...o})),i.availableInstanceIds=this._availableInstanceIds.slice(),i.availableGeometryIds=this._availableGeometryIds.slice(),i.nextIndexStart=this._nextIndexStart,i.nextVertexStart=this._nextVertexStart,i.geometryCount=this._geometryCount,i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.matricesTexture=this._matricesTexture.toJSON(e),i.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(i.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(i.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=r(e.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,u=l.length;c<u;c++){let h=l[c];r(e.shapes,h)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(e.materials,this.material[l]));i.material=o}else i.material=r(e.materials,this.material);if(this.children.length>0){i.children=[];for(let o=0;o<this.children.length;o++)i.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];i.animations.push(r(e.animations,l))}}if(t){let o=a(e.geometries),l=a(e.materials),c=a(e.textures),u=a(e.images),h=a(e.shapes),d=a(e.skeletons),f=a(e.animations),g=a(e.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),u.length>0&&(n.images=u),h.length>0&&(n.shapes=h),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),g.length>0&&(n.nodes=g)}return n.object=i,n;function a(o){let l=[];for(let c in o){let u=o[c];delete u.metadata,l.push(u)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let i=e.children[n];this.add(i.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return mn('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Tl}static set DEFAULT_MATRIX_AUTO_UPDATE(e){mn('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Tl=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return mn('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Al}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){mn('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Al=e}};Et.DEFAULT_UP=new N(0,1,0);var wt=class extends Et{constructor(){super(),this.isGroup=!0,this.type="Group"}},ip={type:"move"},xs=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new wt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new wt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new N,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new N),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new wt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new N,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new N,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let i=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(let x of e.hand.values()){let p=t.getJointPose(x,n),m=this._getHandJoint(c,x);p!==null&&(m.matrix.fromArray(p.transform.matrix),m.matrix.decompose(m.position,m.quaternion,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=p.radius),m.visible=p!==null}let u=c.joints["index-finger-tip"],h=c.joints["thumb-tip"],d=u.position.distanceTo(h.position),f=.02,g=.005;c.inputState.pinching&&d>f+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));o!==null&&(i=t.getPose(e.targetRaySpace,n),i===null&&r!==null&&(i=r),i!==null&&(o.matrix.fromArray(i.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,i.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(i.linearVelocity)):o.hasLinearVelocity=!1,i.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(i.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(ip)))}return o!==null&&(o.visible=i!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new wt;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},bd={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Tn={h:0,s:0,l:0},Ii={h:0,s:0,l:0};function wl(s,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?s+(e-s)*6*t:t<1/2?e:t<2/3?s+(e-s)*6*(2/3-t):s}var Ge=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let i=e;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Rt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,tt.colorSpaceToWorking(this,t),this}setRGB(e,t,n,i=tt.workingColorSpace){return this.r=e,this.g=t,this.b=n,tt.colorSpaceToWorking(this,i),this}setHSL(e,t,n,i=tt.workingColorSpace){if(e=Bc(e,1),t=je(t,0,1),n=je(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,a=2*n-r;this.r=wl(a,r,e+1/3),this.g=wl(a,r,e),this.b=wl(a,r,e-1/3)}return tt.colorSpaceToWorking(this,i),this}setStyle(e,t=Rt){function n(r){r!==void 0&&parseFloat(r)<1&&De("Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,a=i[1],o=i[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:De("Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=i[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(r,16),t);De("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Rt){let n=bd[e.toLowerCase()];return n!==void 0?this.setHex(n,t):De("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=si(e.r),this.g=si(e.g),this.b=si(e.b),this}copyLinearToSRGB(e){return this.r=us(e.r),this.g=us(e.g),this.b=us(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Rt){return tt.workingToColorSpace(Xt.copy(this),e),Math.round(je(Xt.r*255,0,255))*65536+Math.round(je(Xt.g*255,0,255))*256+Math.round(je(Xt.b*255,0,255))}getHexString(e=Rt){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=tt.workingColorSpace){tt.workingToColorSpace(Xt.copy(this),t);let n=Xt.r,i=Xt.g,r=Xt.b,a=Math.max(n,i,r),o=Math.min(n,i,r),l,c,u=(o+a)/2;if(o===a)l=0,c=0;else{let h=a-o;switch(c=u<=.5?h/(a+o):h/(2-a-o),a){case n:l=(i-r)/h+(i<r?6:0);break;case i:l=(r-n)/h+2;break;case r:l=(n-i)/h+4;break}l/=6}return e.h=l,e.s=c,e.l=u,e}getRGB(e,t=tt.workingColorSpace){return tt.workingToColorSpace(Xt.copy(this),t),e.r=Xt.r,e.g=Xt.g,e.b=Xt.b,e}getStyle(e=Rt){tt.workingToColorSpace(Xt.copy(this),e);let t=Xt.r,n=Xt.g,i=Xt.b;return e!==Rt?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(Tn),this.setHSL(Tn.h+e,Tn.s+t,Tn.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Tn),e.getHSL(Ii),Tn.s===0&&(Tn.h=Ii.h),Ii.s===0&&(Ii.h=Tn.h);let n=ar(Tn.h,Ii.h,t),i=ar(Tn.s,Ii.s,t),r=ar(Tn.l,Ii.l,t);return this.setHSL(n,i,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,i=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*i,this.g=r[1]*t+r[4]*n+r[7]*i,this.b=r[2]*t+r[5]*n+r[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Xt=new Ge;Ge.NAMES=bd;var dr=class extends Et{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new ri,this.environmentIntensity=1,this.environmentRotation=new ri,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},An=new N,Qn=new N,El=new N,ei=new N,es=new N,ts=new N,th=new N,Rl=new N,Cl=new N,Il=new N,Pl=new lt,Ll=new lt,Nl=new lt,fr=class s{constructor(e=new N,t=new N,n=new N){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,i){i.subVectors(n,t),An.subVectors(e,t),i.cross(An);let r=i.lengthSq();return r>0?i.multiplyScalar(1/Math.sqrt(r)):i.set(0,0,0)}static getBarycoord(e,t,n,i,r){An.subVectors(i,t),Qn.subVectors(n,t),El.subVectors(e,t);let a=An.dot(An),o=An.dot(Qn),l=An.dot(El),c=Qn.dot(Qn),u=Qn.dot(El),h=a*c-o*o;if(h===0)return r.set(0,0,0),null;let d=1/h,f=(c*l-o*u)*d,g=(a*u-o*l)*d;return r.set(1-f-g,g,f)}static containsPoint(e,t,n,i){return this.getBarycoord(e,t,n,i,ei)===null?!1:ei.x>=0&&ei.y>=0&&ei.x+ei.y<=1}static getInterpolation(e,t,n,i,r,a,o,l){return this.getBarycoord(e,t,n,i,ei)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,ei.x),l.addScaledVector(a,ei.y),l.addScaledVector(o,ei.z),l)}static getInterpolatedAttribute(e,t,n,i,r,a){return Pl.setScalar(0),Ll.setScalar(0),Nl.setScalar(0),Pl.fromBufferAttribute(e,t),Ll.fromBufferAttribute(e,n),Nl.fromBufferAttribute(e,i),a.setScalar(0),a.addScaledVector(Pl,r.x),a.addScaledVector(Ll,r.y),a.addScaledVector(Nl,r.z),a}static isFrontFacing(e,t,n,i){return An.subVectors(n,t),Qn.subVectors(e,t),An.cross(Qn).dot(i)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,i){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[i]),this}setFromAttributeAndIndices(e,t,n,i){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,i),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return An.subVectors(this.c,this.b),Qn.subVectors(this.a,this.b),An.cross(Qn).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return s.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return s.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,i,r){return s.getInterpolation(e,this.a,this.b,this.c,t,n,i,r)}containsPoint(e){return s.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return s.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,i=this.b,r=this.c,a,o;es.subVectors(i,n),ts.subVectors(r,n),Rl.subVectors(e,n);let l=es.dot(Rl),c=ts.dot(Rl);if(l<=0&&c<=0)return t.copy(n);Cl.subVectors(e,i);let u=es.dot(Cl),h=ts.dot(Cl);if(u>=0&&h<=u)return t.copy(i);let d=l*h-u*c;if(d<=0&&l>=0&&u<=0&&l-u>0)return a=l/(l-u),t.copy(n).addScaledVector(es,a);Il.subVectors(e,r);let f=es.dot(Il),g=ts.dot(Il);if(g>=0&&f<=g)return t.copy(r);let x=f*c-l*g;if(x<=0&&c>=0&&g<=0)return o=c/(c-g),t.copy(n).addScaledVector(ts,o);let p=u*g-f*h;if(p<=0&&h-u>=0&&f-g>=0)return th.subVectors(r,i),o=(h-u)/(h-u+(f-g)),t.copy(i).addScaledVector(th,o);let m=1/(p+x+d);return a=x*m,o=d*m,t.copy(n).addScaledVector(es,a).addScaledVector(ts,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},un=class{constructor(e=new N(1/0,1/0,1/0),t=new N(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(wn.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(wn.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=wn.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,wn):wn.fromBufferAttribute(r,a),wn.applyMatrix4(e.matrixWorld),this.expandByPoint(wn);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),ha.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),ha.copy(n.boundingBox)),ha.applyMatrix4(e.matrixWorld),this.union(ha)}let i=e.children;for(let r=0,a=i.length;r<a;r++)this.expandByObject(i[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return e.isEmpty()?!1:(this.clampPoint(e.center,wn),wn.distanceToSquared(e.center)<=e.radius*e.radius)}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty()||(this.getCenter(Zs),da.subVectors(this.max,Zs),ns.subVectors(e.a,Zs),is.subVectors(e.b,Zs),ss.subVectors(e.c,Zs),!Dl(sp,ns,is,ss,da)))return!1;_i.subVectors(is,ns),xi.subVectors(ss,is),Pi.subVectors(ns,ss);let t=[0,-_i.z,_i.y,0,-xi.z,xi.y,0,-Pi.z,Pi.y,_i.z,0,-_i.x,xi.z,0,-xi.x,Pi.z,0,-Pi.x,-_i.y,_i.x,0,-xi.y,xi.x,0,-Pi.y,Pi.x,0];return Dl(t,ns,is,ss,da)?(fa.crossVectors(_i,xi),t=[fa.x,fa.y,fa.z],Dl(t,ns,is,ss,da)):!1}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,wn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(wn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(ti[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),ti[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),ti[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),ti[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),ti[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),ti[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),ti[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),ti[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(ti),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},ti=[new N,new N,new N,new N,new N,new N,new N,new N],wn=new N,ha=new un,ns=new N,is=new N,ss=new N,_i=new N,xi=new N,Pi=new N,Zs=new N,da=new N,fa=new N,Li=new N,sp=[1,0,0,0,1,0,0,0,1];function Dl(s,e,t,n,i){for(let r=0,a=s.length-3;r<=a;r+=3){Li.fromArray(s,r);let o=i.x*Math.abs(Li.x)+i.y*Math.abs(Li.y)+i.z*Math.abs(Li.z),l=e.dot(Li),c=t.dot(Li),u=n.dot(Li);if(Math.max(-Math.max(l,c,u),Math.min(l,c,u))>o)return!1}return!0}var It=new N,pa=new le,rp=0,kt=class extends kn{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:rp++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Fc,this.updateRanges=[],this.gpuType=Qt,this.version=0,this._normalizationScale=e!==void 0?sl(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let i=0,r=this.itemSize;i<r;i++)this.array[e+i]=t.array[n+i];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)pa.fromBufferAttribute(this,t),pa.applyMatrix3(e),this.setXY(t,pa.x,pa.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.applyMatrix3(e),this.setXYZ(t,It.x,It.y,It.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.applyMatrix4(e),this.setXYZ(t,It.x,It.y,It.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.applyNormalMatrix(e),this.setXYZ(t,It.x,It.y,It.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.transformDirection(e),this.setXYZ(t,It.x,It.y,It.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):zc(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):kc(e,this.array)}};var ys=class extends kt{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var vs=class extends kt{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var at=class extends kt{constructor(e,t,n){super(new Float32Array(e),t,n)}},ap=new un,Js=new N,Ul=new N,tn=class{constructor(e=new N,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):ap.setFromPoints(e).getCenter(n);let i=0;for(let r=0,a=e.length;r<a;r++)i=Math.max(i,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(i),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Js.subVectors(e,this.center);let t=Js.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),i=(n-this.radius)*.5;this.center.addScaledVector(Js,i/n),this.radius+=i}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Ul.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Js.copy(e.center).add(Ul)),this.expandByPoint(Js.copy(e.center).sub(Ul))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},op=0,dn=new Ye,Fl=new Et,rs=new N,ln=new un,$s=new un,Dn=new N,ma=new N,ga=new N,Ct=class s extends kn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:op++}),this.uuid=Ln(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(If(e)?vs:ys)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Ke().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let i=this.attributes.tangent;return i!==void 0&&(i.transformDirection(e),i.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return dn.makeRotationFromQuaternion(e),this.applyMatrix4(dn),this}rotateX(e){return dn.makeRotationX(e),this.applyMatrix4(dn),this}rotateY(e){return dn.makeRotationY(e),this.applyMatrix4(dn),this}rotateZ(e){return dn.makeRotationZ(e),this.applyMatrix4(dn),this}translate(e,t,n){return dn.makeTranslation(e,t,n),this.applyMatrix4(dn),this}scale(e,t,n){return dn.makeScale(e,t,n),this.applyMatrix4(dn),this}lookAt(e){return Fl.lookAt(e),Fl.updateMatrix(),this.applyMatrix4(Fl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(rs).negate(),this.translate(rs.x,rs.y,rs.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let i=0,r=e.length;i<r;i++){let a=e[i];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new at(n,3))}else{let n=Math.min(e.length,t.count);for(let i=0;i<n;i++){let r=e[i];t.setXYZ(i,r.x,r.y,r.z||0)}e.length>t.count&&De("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new un);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){He("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new N(-1/0,-1/0,-1/0),new N(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,i=t.length;n<i;n++){let r=t[n];ln.setFromBufferAttribute(r),this.morphTargetsRelative?(ma.addVectors(this.boundingBox.min,ln.min),ga.addVectors(this.boundingBox.max,ln.max),this.boundingBox.expandByPoint(ma),this.boundingBox.expandByPoint(ga)):(this.boundingBox.expandByPoint(ln.min),this.boundingBox.expandByPoint(ln.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&He('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new tn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){He("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new N,1/0);return}if(e){let n=this.boundingSphere.center;if(ln.setFromBufferAttribute(e),t)for(let r=0,a=t.length;r<a;r++){let o=t[r];$s.setFromBufferAttribute(o),this.morphTargetsRelative?(ma.addVectors(ln.min,$s.min),ga.addVectors(ln.max,$s.max),ln.expandByPoint(ma),ln.expandByPoint(ga)):(ln.expandByPoint($s.min),ln.expandByPoint($s.max))}ln.getCenter(n);let i=0;for(let r=0,a=e.count;r<a;r++)Dn.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(Dn));if(t)for(let r=0,a=t.length;r<a;r++){let o=t[r],l=this.morphTargetsRelative;for(let c=0,u=o.count;c<u;c++)Dn.fromBufferAttribute(o,c),l&&(rs.fromBufferAttribute(e,c),Dn.add(rs)),i=Math.max(i,n.distanceToSquared(Dn))}this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&He('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){He("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,i=t.normal,r=t.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new kt(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(n.count);for(let D=0;D<n.count;D++)o[D]=new N,l[D]=new N;let u=new N,h=new N,d=new N,f=new le,g=new le,x=new le,p=new N,m=new N;function b(D,C,F){c[D]=c[C]=c[F]=1,u.fromBufferAttribute(n,D),h.fromBufferAttribute(n,C),d.fromBufferAttribute(n,F),f.fromBufferAttribute(r,D),g.fromBufferAttribute(r,C),x.fromBufferAttribute(r,F),h.sub(u),d.sub(u),g.sub(f),x.sub(f);let k=1/(g.x*x.y-x.x*g.y);isFinite(k)&&(p.copy(h).multiplyScalar(x.y).addScaledVector(d,-g.y).multiplyScalar(k),m.copy(d).multiplyScalar(g.x).addScaledVector(h,-x.x).multiplyScalar(k),o[D].add(p),o[C].add(p),o[F].add(p),l[D].add(m),l[C].add(m),l[F].add(m))}let E=this.groups;E.length===0&&(E=[{start:0,count:e.count}]);for(let D=0,C=E.length;D<C;++D){let F=E[D],k=F.start,P=F.count;for(let B=k,W=Math.min(e.count,k+P);B<W;B+=3)b(e.getX(B+0),e.getX(B+1),e.getX(B+2))}let S=new N,A=new N,M=new N,_=new N;function T(D){M.fromBufferAttribute(i,D),_.copy(M);let C=o[D];S.copy(C),S.sub(M.multiplyScalar(M.dot(C))).normalize(),S.lengthSq()===0&&(Math.abs(_.x)<.9?S.set(1,0,0):S.set(0,1,0),S.crossVectors(_,S).normalize()),A.crossVectors(_,C);let k=A.dot(l[D])<0?-1:1;a.setXYZW(D,S.x,S.y,S.z,k)}for(let D=0,C=n.count;D<C;++D)c[D]&&T(D);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new kt(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let i=new N,r=new N,a=new N,o=new N,l=new N,c=new N,u=new N,h=new N;if(e)for(let d=0,f=e.count;d<f;d+=3){let g=e.getX(d+0),x=e.getX(d+1),p=e.getX(d+2);i.fromBufferAttribute(t,g),r.fromBufferAttribute(t,x),a.fromBufferAttribute(t,p),u.subVectors(a,r),h.subVectors(i,r),u.cross(h),o.fromBufferAttribute(n,g),l.fromBufferAttribute(n,x),c.fromBufferAttribute(n,p),o.add(u),l.add(u),c.add(u),n.setXYZ(g,o.x,o.y,o.z),n.setXYZ(x,l.x,l.y,l.z),n.setXYZ(p,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)i.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),a.fromBufferAttribute(t,d+2),u.subVectors(a,r),h.subVectors(i,r),u.cross(h),n.setXYZ(d+0,u.x,u.y,u.z),n.setXYZ(d+1,u.x,u.y,u.z),n.setXYZ(d+2,u.x,u.y,u.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Dn.fromBufferAttribute(e,t),Dn.normalize(),e.setXYZ(t,Dn.x,Dn.y,Dn.z)}toNonIndexed(){function e(o,l){let c=o.array,u=o.itemSize,h=o.normalized,d=new c.constructor(l.length*u),f=0,g=0;for(let x=0,p=l.length;x<p;x++){o.isInterleavedBufferAttribute?f=l[x]*o.data.stride+o.offset:f=l[x]*u;for(let m=0;m<u;m++)d[g++]=c[f++]}return new kt(d,u,h)}if(this.index===null)return De("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new s,n=this.index.array,i=this.attributes;for(let o in i){let l=i[o],c=e(l,n);t.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let u=0,h=c.length;u<h;u++){let d=c[u],f=e(d,n);l.push(f)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let i={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],u=[];for(let h=0,d=c.length;h<d;h++){let f=c[h];u.push(f.toJSON(e.data))}u.length>0&&(i[l]=u,r=!0)}r&&(e.data.morphAttributes=i,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let i=e.attributes;for(let c in i){let u=i[c];this.setAttribute(c,u.clone(t))}let r=e.morphAttributes;for(let c in r){let u=[],h=r[c];for(let d=0,f=h.length;d<f;d++)u.push(h[d].clone(t));this.morphAttributes[c]=u}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let c=0,u=a.length;c<u;c++){let h=a[c];this.addGroup(h.start,h.count,h.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},Ms=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=Fc,this.updateRanges=[],this.version=0,this.uuid=Ln()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let i=0,r=this.stride;i<r;i++)this.array[e+i]=t.array[n+i];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=nh(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=this.array.slice(0).buffer);let n=new this.array.constructor(e.arrayBuffers[t]),i=new this.constructor(n,this.stride);return i.setUsage(this.usage),i}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=nh(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:t,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function nh(s){return s.buffer._uuid===void 0&&(s.buffer._uuid=Ln()),s.byteOffset===0&&s.byteLength===s.buffer.byteLength?s.buffer._uuid:s.buffer._uuid+":"+s.byteOffset+":"+s.byteLength}var Kt=new N,Ss=class s{constructor(e,t,n,i=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=i,this._normalizationScale=e!==void 0?sl(e.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)Kt.fromBufferAttribute(this,t),Kt.applyMatrix4(e),this.setXYZ(t,Kt.x,Kt.y,Kt.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Kt.fromBufferAttribute(this,t),Kt.applyNormalMatrix(e),this.setXYZ(t,Kt.x,Kt.y,Kt.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Kt.fromBufferAttribute(this,t),Kt.transformDirection(e),this.setXYZ(t,Kt.x,Kt.y,Kt.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=this._denormalize(t)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=this._denormalize(t)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=this._denormalize(t)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=this._denormalize(t)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),i=this._normalize(i),r=this._normalize(r)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this.data.array[e+3]=r,this}clone(e){if(e===void 0){ur("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return new kt(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new s(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){ur("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):zc(e,this.data.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):kc(e,this.data.array)}},Ol=new N,lp=new N,cp=new Ke,En=class{constructor(e=new N(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,i){return this.normal.set(e,t,n),this.constant=i,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let i=Ol.subVectors(n,t).cross(lp.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(i,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let i=e.delta(Ol),r=this.normal.dot(i);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(i,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||cp.getNormalMatrix(e),i=this.coplanarPoint(Ol).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},up=0,nn=class extends kn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:up++}),this.uuid=Ln(),this.name="",this.type="Material",this.blending=Us,this.side=Wn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=mc,this.blendDst=gc,this.blendEquation=qi,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ge(0,0,0),this.blendAlpha=0,this.depthFunc=hs,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=fd,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ha,this.stencilZFail=Ha,this.stencilZPass=Ha,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){De(`Material: parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){De(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}i&&i.isColor?i.set(n):i&&i.isVector2&&n&&n.isVector2||i&&i.isEuler&&n&&n.isEuler||i&&i.isVector3&&n&&n.isVector3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function i(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(t){let r=i(e.textures),a=i(e.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new Ge().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(n=>new En().fromJSON(n))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let n=e.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new le().fromArray(n)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new le().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let i=t.length;n=new Array(i);for(let r=0;r!==i;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var ni=new N,Bl=new N,_a=new N,xa=new N,Mi=class{constructor(e=new N,t=new N(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ni)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=ni.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ni.copy(this.origin).addScaledVector(this.direction,t),ni.distanceToSquared(e))}distanceSqToSegment(e,t,n,i){Bl.copy(e).add(t).multiplyScalar(.5),_a.copy(t).sub(e).normalize(),xa.copy(this.origin).sub(Bl);let r=e.distanceTo(t)*.5,a=-this.direction.dot(_a),o=xa.dot(this.direction),l=-xa.dot(_a),c=xa.lengthSq(),u=Math.abs(1-a*a),h,d,f,g;if(u>0)if(h=a*l-o,d=a*o-l,g=r*u,h>=0)if(d>=-g)if(d<=g){let x=1/u;h*=x,d*=x,f=h*(h+a*d+2*o)+d*(a*h+d+2*l)+c}else d=r,h=Math.max(0,-(a*d+o)),f=-h*h+d*(d+2*l)+c;else d=-r,h=Math.max(0,-(a*d+o)),f=-h*h+d*(d+2*l)+c;else d<=-g?(h=Math.max(0,-(-a*r+o)),d=h>0?-r:Math.min(Math.max(-r,-l),r),f=-h*h+d*(d+2*l)+c):d<=g?(h=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(h=Math.max(0,-(a*r+o)),d=h>0?r:Math.min(Math.max(-r,-l),r),f=-h*h+d*(d+2*l)+c);else d=a>0?-r:r,h=Math.max(0,-(a*d+o)),f=-h*h+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,h),i&&i.copy(Bl).addScaledVector(_a,d),f}intersectSphere(e,t){if(e.radius<0)return null;ni.subVectors(e.center,this.origin);let n=ni.dot(this.direction),i=ni.dot(ni)-n*n,r=e.radius*e.radius;if(i>r)return null;let a=Math.sqrt(r-i),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,i,r,a,o,l,c=1/this.direction.x,u=1/this.direction.y,h=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,i=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,i=(e.min.x-d.x)*c),u>=0?(r=(e.min.y-d.y)*u,a=(e.max.y-d.y)*u):(r=(e.max.y-d.y)*u,a=(e.min.y-d.y)*u),n>a||r>i||((r>n||isNaN(n))&&(n=r),(a<i||isNaN(i))&&(i=a),h>=0?(o=(e.min.z-d.z)*h,l=(e.max.z-d.z)*h):(o=(e.max.z-d.z)*h,l=(e.min.z-d.z)*h),n>l||o>i)||((o>n||n!==n)&&(n=o),(l<i||i!==i)&&(i=l),i<0)?null:this.at(n>=0?n:i,t)}intersectsBox(e){return this.intersectBox(e,ni)!==null}intersectTriangle(e,t,n,i,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,u=o.z,h=e.x-a.x,d=e.y-a.y,f=e.z-a.z,g=t.x-a.x,x=t.y-a.y,p=t.z-a.z,m=n.x-a.x,b=n.y-a.y,E=n.z-a.z,S=Math.abs(l),A=Math.abs(c),M=Math.abs(u),_,T,D,C,F,k,P,B,W,Z,G,ne;if(S>=A&&S>=M?(D=l,k=h,W=g,ne=m,l>=0?(_=c,T=u,C=d,F=f,P=x,B=p,Z=b,G=E):(_=u,T=c,C=f,F=d,P=p,B=x,Z=E,G=b)):A>=M?(D=c,k=d,W=x,ne=b,c>=0?(_=u,T=l,C=f,F=h,P=p,B=g,Z=E,G=m):(_=l,T=u,C=h,F=f,P=g,B=p,Z=m,G=E)):(D=u,k=f,W=p,ne=E,u>=0?(_=l,T=c,C=h,F=d,P=g,B=x,Z=m,G=b):(_=c,T=l,C=d,F=h,P=x,B=g,Z=b,G=m)),D===0)return null;let X=_/D,ie=T/D,me=1/D,be=C-X*k,Xe=F-ie*k,K=P-X*W,ve=B-ie*W,Ee=Z-X*ne,Ue=G-ie*ne,de=Ee*ve-Ue*K,Le=be*Ue-Xe*Ee,pt=K*Xe-ve*be;if(i){if(de<0||Le<0||pt<0)return null}else if((de<0||Le<0||pt<0)&&(de>0||Le>0||pt>0))return null;let Oe=de+Le+pt;if(Oe===0)return null;let qe=me*(de*k+Le*W+pt*ne);return(Oe>0?qe<0:qe>0)?null:this.at(qe/Oe,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},gn=class extends nn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ge(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new ri,this.combine=_c,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},ih=new Ye,Ni=new Mi,ya=new tn,sh=new N,va=new N,Ma=new N,Sa=new N,rh=new N,ah=new N,oh=new N,ba=new le,Ta=new le,Aa=new le,zl=new lt,wa=new lt,lh=new N,Ea=new N,zt=class extends Et{constructor(e=new Ct,t=new gn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=i.length;r<a;r++){let o=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){return this.getVertexAttribute("position",e,t)}getVertexAttribute(e,t,n){let i=this.geometry,r=i.attributes[e],a=i.morphAttributes[e],o=i.morphTargetsRelative;n.fromBufferAttribute(r,t);let l=this.morphTargetInfluences;if(a&&l){wa.setScalar(0);for(let c=0,u=a.length;c<u;c++){let h=l[c];h!==0&&(zl.fromBufferAttribute(a[c],t),o?wa.addScaledVector(zl,h):wa.addScaledVector(zl.sub(n),h))}n.add(wa)}return n}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.material,r=this.matrixWorld;i!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),ya.copy(n.boundingSphere),ya.applyMatrix4(r),Ni.copy(e.ray).recast(e.near),!(ya.containsPoint(Ni.origin)===!1&&(Ni.intersectSphere(ya,sh)===null||Ni.origin.distanceToSquared(sh)>(e.far-e.near)**2))&&(ih.copy(r).invert(),Ni.copy(e.ray).applyMatrix4(ih),!(n.boundingBox!==null&&Ni.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,Ni)))}_computeIntersections(e,t,n){let i,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,u=r.attributes.uv1,h=r.attributes.normal,d=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,x=d.length;g<x;g++){let p=d[g],m=a[p.materialIndex],b=Math.max(p.start,f.start),E=Math.min(o.count,Math.min(p.start+p.count,f.start+f.count));for(let S=b,A=E;S<A;S+=3){let M=o.getX(S),_=o.getX(S+1),T=o.getX(S+2);i=Ra(this,m,e,n,c,u,h,M,_,T),i&&(i.faceIndex=Math.floor(S/3),i.face.materialIndex=p.materialIndex,t.push(i))}}else{let g=Math.max(0,f.start),x=Math.min(o.count,f.start+f.count);for(let p=g,m=x;p<m;p+=3){let b=o.getX(p),E=o.getX(p+1),S=o.getX(p+2);i=Ra(this,a,e,n,c,u,h,b,E,S),i&&(i.faceIndex=Math.floor(p/3),t.push(i))}}else if(l!==void 0)if(Array.isArray(a))for(let g=0,x=d.length;g<x;g++){let p=d[g],m=a[p.materialIndex],b=Math.max(p.start,f.start),E=Math.min(l.count,Math.min(p.start+p.count,f.start+f.count));for(let S=b,A=E;S<A;S+=3){let M=S,_=S+1,T=S+2;i=Ra(this,m,e,n,c,u,h,M,_,T),i&&(i.faceIndex=Math.floor(S/3),i.face.materialIndex=p.materialIndex,t.push(i))}}else{let g=Math.max(0,f.start),x=Math.min(l.count,f.start+f.count);for(let p=g,m=x;p<m;p+=3){let b=p,E=p+1,S=p+2;i=Ra(this,a,e,n,c,u,h,b,E,S),i&&(i.faceIndex=Math.floor(p/3),t.push(i))}}}};function hp(s,e,t,n,i,r,a,o){let l;if(e.side===jt?l=n.intersectTriangle(a,r,i,!0,o):l=n.intersectTriangle(i,r,a,e.side===Wn,o),l===null)return null;Ea.copy(o),Ea.applyMatrix4(s.matrixWorld);let c=t.ray.origin.distanceTo(Ea);return c<t.near||c>t.far?null:{distance:c,point:Ea.clone(),object:s}}function Ra(s,e,t,n,i,r,a,o,l,c){s.getVertexAttribute("position",o,va),s.getVertexAttribute("position",l,Ma),s.getVertexAttribute("position",c,Sa);let u=hp(s,e,t,n,va,Ma,Sa,lh);if(u){let h=new N;fr.getBarycoord(lh,va,Ma,Sa,h),i&&(s.getVertexAttribute("uv",o,ba),s.getVertexAttribute("uv",l,Ta),s.getVertexAttribute("uv",c,Aa),u.uv=new le().addScaledVector(ba,h.x).addScaledVector(Ta,h.y).addScaledVector(Aa,h.z)),r&&(s.getVertexAttribute("uv1",o,ba),s.getVertexAttribute("uv1",l,Ta),s.getVertexAttribute("uv1",c,Aa),u.uv1=new le().addScaledVector(ba,h.x).addScaledVector(Ta,h.y).addScaledVector(Aa,h.z)),a&&(s.getVertexAttribute("normal",o,rh),s.getVertexAttribute("normal",l,ah),s.getVertexAttribute("normal",c,oh),u.normal=new N().addScaledVector(rh,h.x).addScaledVector(ah,h.y).addScaledVector(oh,h.z),u.normal.dot(n.direction)>0&&u.normal.multiplyScalar(-1));let d={a:o,b:l,c,normal:new N,materialIndex:0};fr.getNormal(va,Ma,Sa,d.normal),u.face=d,u.barycoord=h}return u}var js=new lt,ch=new lt,uh=new lt,hh=new lt,Qs=new lt,Ca=new N,kl=new tn,dh=new Ye,Gl=new Mi,pr=class extends zt{constructor(e,t){super(e,t),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=Kl,this.bindMatrix=new Ye,this.bindMatrixInverse=new Ye,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let e=this.geometry;this.boundingBox===null&&(this.boundingBox=new un),this.boundingBox.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,Ca),this.boundingBox.expandByPoint(Ca)}computeBoundingSphere(){let e=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new tn),this.boundingSphere.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,Ca),this.boundingSphere.expandByPoint(Ca)}copy(e,t){return super.copy(e,t),this.bindMode=e.bindMode,this.bindMatrix.copy(e.bindMatrix),this.bindMatrixInverse.copy(e.bindMatrixInverse),this.skeleton=e.skeleton,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}raycast(e,t){let n=this.material,i=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),kl.copy(this.boundingSphere),kl.applyMatrix4(i),e.ray.intersectsSphere(kl)!==!1&&(dh.copy(i).invert(),Gl.copy(e.ray).applyMatrix4(dh),!(this.boundingBox!==null&&Gl.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(e,t,Gl)))}getVertexAttribute(e,t,n){return super.getVertexAttribute(e,t,n),e==="position"?this.applyBoneTransform(t,n):(e==="normal"||e==="tangent")&&(Qs.set(n.x,n.y,n.z,0),this.applyBoneTransform(t,Qs),n.x=Qs.x,n.y=Qs.y,n.z=Qs.z),n}bind(e,t){this.skeleton=e,t===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),t=this.matrixWorld),this.bindMatrix.copy(t),this.bindMatrixInverse.copy(t).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let e=new lt,t=this.geometry.attributes.skinWeight;for(let n=0,i=t.count;n<i;n++){e.fromBufferAttribute(t,n);let r=1/e.manhattanLength();r!==1/0?e.multiplyScalar(r):e.set(1,0,0,0),t.setXYZW(n,e.x,e.y,e.z,e.w)}}updateMatrixWorld(e){super.updateMatrixWorld(e),this.bindMode===Kl?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===cd?this.bindMatrixInverse.copy(this.bindMatrix).invert():De("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(e,t){let n=this.skeleton,i=this.geometry;ch.fromBufferAttribute(i.attributes.skinIndex,e),uh.fromBufferAttribute(i.attributes.skinWeight,e),t.isVector4?(js.copy(t),t.set(0,0,0,0)):(js.set(t.x,t.y,t.z,1),t.set(0,0,0)),js.applyMatrix4(this.bindMatrix);for(let r=0;r<4;r++){let a=uh.getComponent(r);if(a!==0){let o=ch.getComponent(r);hh.copy(js).applyMatrix4(n.boneInverses[o]).applyMatrix4(n.bones[o].matrixWorld),t.addScaledVector(hh,a)}}return t.isVector4&&(t.w=js.w),t.applyMatrix4(this.bindMatrixInverse)}},bs=class extends Et{constructor(){super(),this.isBone=!0,this.type="Bone"}},Ts=class extends Ut{constructor(e=null,t=1,n=1,i,r,a,o,l,c=yt,u=yt,h,d){super(null,a,o,l,c,u,i,r,h,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},fh=new Ye,dp=new Ye,mr=class s{constructor(e=[],t=[]){this.uuid=Ln(),this.bones=e.slice(0),this.boneInverses=t,this.boneMatrices=null,this.previousBoneMatrices=null,this.boneTexture=null,this.previousBoneTexture=null,this.init()}init(){let e=this.bones,t=this.boneInverses;if(this.boneMatrices=new Float32Array(e.length*16),t.length===0)this.calculateInverses();else if(e.length!==t.length){De("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,i=this.bones.length;n<i;n++)this.boneInverses.push(new Ye)}}calculateInverses(){this.boneInverses.length=0;for(let e=0,t=this.bones.length;e<t;e++){let n=new Ye;this.bones[e]&&n.copy(this.bones[e].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&n.matrixWorld.copy(this.boneInverses[e]).invert()}for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let e=this.bones,t=this.boneInverses,n=this.boneMatrices,i=this.boneTexture;for(let r=0,a=e.length;r<a;r++){let o=e[r]?e[r].matrixWorld:dp;fh.multiplyMatrices(o,t[r]),fh.toArray(n,r*16)}i!==null&&(i.needsUpdate=!0)}clone(){return new s(this.bones,this.boneInverses)}computeBoneTexture(){let e=Math.sqrt(this.bones.length*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4);t.set(this.boneMatrices);let n=new Ts(t,e,e,yn,Qt);return n.needsUpdate=!0,this.boneMatrices=t,this.boneTexture=n,this}getBoneByName(e){for(let t=0,n=this.bones.length;t<n;t++){let i=this.bones[t];if(i.name===e)return i}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null),this.previousBoneTexture!==null&&(this.previousBoneTexture.dispose(),this.previousBoneTexture=null)}fromJSON(e,t){this.uuid=e.uuid;for(let n=0,i=e.bones.length;n<i;n++){let r=e.bones[n],a=t[r];a===void 0&&(De("Skeleton: No bone found with UUID:",r),a=new bs),this.bones.push(a),this.boneInverses.push(new Ye().fromArray(e.boneInverses[n]))}return this.init(),this}toJSON(){let e={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};e.uuid=this.uuid;let t=this.bones,n=this.boneInverses;for(let i=0,r=t.length;i<r;i++){let a=t[i];e.bones.push(a.uuid);let o=n[i];e.boneInverses.push(o.toArray())}return e}},ai=class extends kt{constructor(e,t,n,i=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=i}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},as=new Ye,ph=new Ye,Ia=[],mh=new un,fp=new Ye,er=new zt,tr=new tn,gr=class extends zt{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new ai(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let i=0;i<n;i++)this.setMatrixAt(i,fp)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new un),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,as),mh.copy(e.boundingBox).applyMatrix4(as),this.boundingBox.union(mh)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new tn),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,as),tr.copy(e.boundingSphere).applyMatrix4(as),this.boundingSphere.union(tr)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture!==null?e.morphTexture.clone():null,this.instanceColor=e.instanceColor!==null?e.instanceColor.clone():null,this.count=e.count,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,i=this.morphTexture.source.data.data,r=n.length+1,a=e*r+1;for(let o=0;o<n.length;o++)n[o]=i[a+o]}raycast(e,t){let n=this.matrixWorld,i=this.count;if(er.geometry=this.geometry,er.material=this.material,er.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),tr.copy(this.boundingSphere),tr.applyMatrix4(n),e.ray.intersectsSphere(tr)!==!1))for(let r=0;r<i;r++){this.getMatrixAt(r,as),ph.multiplyMatrices(n,as),er.matrixWorld=ph,er.raycast(e,Ia);for(let a=0,o=Ia.length;a<o;a++){let l=Ia[a];l.instanceId=r,l.object=this,t.push(l)}Ia.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new ai(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,i=n.length+1;this.morphTexture===null&&(this.morphTexture=new Ts(new Float32Array(i*this.count),i,this.count,bo,Qt));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=i*e;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},Di=new tn,pp=new le(.5,.5),Pa=new N,Si=class{constructor(e=new En,t=new En,n=new En,i=new En,r=new En,a=new En){this.planes=[e,t,n,i,r,a]}set(e,t,n,i,r,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(i),o[4].copy(r),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=pn,n=!1){let i=this.planes,r=e.elements,a=r[0],o=r[1],l=r[2],c=r[3],u=r[4],h=r[5],d=r[6],f=r[7],g=r[8],x=r[9],p=r[10],m=r[11],b=r[12],E=r[13],S=r[14],A=r[15];if(i[0].setComponents(c-a,f-u,m-g,A-b).normalize(),i[1].setComponents(c+a,f+u,m+g,A+b).normalize(),i[2].setComponents(c+o,f+h,m+x,A+E).normalize(),i[3].setComponents(c-o,f-h,m-x,A-E).normalize(),n)i[4].setComponents(l,d,p,S).normalize(),i[5].setComponents(c-l,f-d,m-p,A-S).normalize();else if(i[4].setComponents(c-l,f-d,m-p,A-S).normalize(),t===pn)i[5].setComponents(c+l,f+d,m+p,A+S).normalize();else if(t===fs)i[5].setComponents(l,d,p,S).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Di.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Di.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Di)}intersectsSprite(e){Di.center.set(0,0,0);let t=pp.distanceTo(e.center);return Di.radius=.7071067811865476+t,Di.applyMatrix4(e.matrixWorld),this.intersectsSphere(Di)}intersectsSphere(e){let t=this.planes,n=e.center,i=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<i)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let i=t[n];if(Pa.x=i.normal.x>0?e.max.x:e.min.x,Pa.y=i.normal.y>0?e.max.y:e.min.y,Pa.z=i.normal.z>0?e.max.z:e.min.z,i.distanceToPoint(Pa)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},gh=new Ye,Qa=class s{constructor(){this.coordinateSystem=pn,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let i=0;i<t.length;i++){let r=t[i];gh.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[i]===void 0&&(n[i]=new Si),n[i].setFromProjectionMatrix(gh,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let i=0;i<e._count;i++)t[i]===void 0&&(t[i]=new Si),t[i].copy(n[i]);return this._count=e._count,this}clone(){return new s().copy(this)}};var As=class extends nn{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Ge(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},eo=new N,to=new N,_h=new Ye,nr=new Mi,La=new tn,Hl=new N,xh=new N,Bi=class extends Et{constructor(e=new Ct,t=new As){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let i=1,r=t.count;i<r;i++)eo.fromBufferAttribute(t,i-1),to.fromBufferAttribute(t,i),n[i]=n[i-1],n[i]+=eo.distanceTo(to);e.setAttribute("lineDistance",new at(n,1))}else De("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),La.copy(n.boundingSphere),La.applyMatrix4(i),La.radius+=r,e.ray.intersectsSphere(La)===!1)return;_h.copy(i).invert(),nr.copy(e.ray).applyMatrix4(_h);let o=r/i.getMaxScaleOnAxis(),l=o*o,c=this.isLineSegments?2:1,u=n.index,d=n.attributes.position;if(u!==null){let f=Math.max(0,a.start),g=Math.min(u.count,a.start+a.count);for(let x=f,p=g-1;x<p;x+=c){let m=u.getX(x),b=u.getX(x+1),E=Na(this,e,nr,l,m,b,x);E&&t.push(E)}if(this.isLineLoop){let x=u.getX(g-1),p=u.getX(f),m=Na(this,e,nr,l,x,p,g-1);m&&t.push(m)}}else{let f=Math.max(0,a.start),g=Math.min(d.count,a.start+a.count);for(let x=f,p=g-1;x<p;x+=c){let m=Na(this,e,nr,l,x,x+1,x);m&&t.push(m)}if(this.isLineLoop){let x=Na(this,e,nr,l,g-1,f,g-1);x&&t.push(x)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=i.length;r<a;r++){let o=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Na(s,e,t,n,i,r,a){let o=s.geometry.attributes.position;if(eo.fromBufferAttribute(o,i),to.fromBufferAttribute(o,r),t.distanceSqToSegment(eo,to,Hl,xh)>n)return;Hl.applyMatrix4(s.matrixWorld);let c=e.ray.origin.distanceTo(Hl);if(!(c<e.near||c>e.far))return{distance:c,point:xh.clone().applyMatrix4(s.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:s}}var yh=new N,vh=new N,_r=class extends Bi{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let i=0,r=t.count;i<r;i+=2)yh.fromBufferAttribute(t,i),vh.fromBufferAttribute(t,i+1),n[i]=i===0?0:n[i-1],n[i+1]=n[i]+yh.distanceTo(vh);e.setAttribute("lineDistance",new at(n,1))}else De("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},xr=class extends Bi{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type="LineLoop"}},ws=class extends nn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Ge(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Mh=new Ye,Ql=new Mi,Da=new tn,Ua=new N,yr=class extends Et{constructor(e=new Ct,t=new ws){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Da.copy(n.boundingSphere),Da.applyMatrix4(i),Da.radius+=r,e.ray.intersectsSphere(Da)===!1)return;Mh.copy(i).invert(),Ql.copy(e.ray).applyMatrix4(Mh);let o=r/i.getMaxScaleOnAxis(),l=o*o,c=n.index,h=n.attributes.position;if(c!==null){let d=Math.max(0,a.start),f=Math.min(c.count,a.start+a.count);for(let g=d,x=f;g<x;g++){let p=c.getX(g);Ua.fromBufferAttribute(h,p),Sh(Ua,p,l,i,e,t,this)}}else{let d=Math.max(0,a.start),f=Math.min(h.count,a.start+a.count);for(let g=d,x=f;g<x;g++)Ua.fromBufferAttribute(h,g),Sh(Ua,g,l,i,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=i.length;r<a;r++){let o=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Sh(s,e,t,n,i,r,a){let o=Ql.distanceSqToPoint(s);if(o<t){let l=new N;Ql.closestPointToPoint(s,l),l.applyMatrix4(n);let c=i.ray.origin.distanceTo(l);if(c<i.near||c>i.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:a})}}var vr=class extends Ut{constructor(e=[],t=fi,n,i,r,a,o,l,c,u){super(e,t,n,i,r,a,o,l,c,u),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Mr=class extends Ut{constructor(e,t,n,i,r,a,o,l,c){super(e,t,n,i,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var oi=class extends Ut{constructor(e,t,n=In,i,r,a,o=yt,l=yt,c,u=zn,h=1){if(u!==zn&&u!==Yn)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:e,height:t,depth:h};super(d,i,r,a,o,l,u,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new gs(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Sr=class extends oi{constructor(e,t=In,n=fi,i,r,a=yt,o=yt,l,c=zn){let u={width:e,height:e,depth:1},h=[u,u,u,u,u,u];super(e,e,t,n,i,r,a,o,l,c),this.image=h,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},br=class extends Ut{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Jt=class s extends Ct{constructor(e=1,t=1,n=1,i=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:i,heightSegments:r,depthSegments:a};let o=this;i=Math.floor(i),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],u=[],h=[],d=0,f=0;g("z","y","x",-1,-1,n,t,e,a,r,0),g("z","y","x",1,-1,n,t,-e,a,r,1),g("x","z","y",1,1,e,n,t,i,a,2),g("x","z","y",1,-1,e,n,-t,i,a,3),g("x","y","z",1,-1,e,t,n,i,r,4),g("x","y","z",-1,-1,e,t,-n,i,r,5),this.setIndex(l),this.setAttribute("position",new at(c,3)),this.setAttribute("normal",new at(u,3)),this.setAttribute("uv",new at(h,2));function g(x,p,m,b,E,S,A,M,_,T,D){let C=S/_,F=A/T,k=S/2,P=A/2,B=M/2,W=_+1,Z=T+1,G=0,ne=0,X=new N;for(let ie=0;ie<Z;ie++){let me=ie*F-P;for(let be=0;be<W;be++){let Xe=be*C-k;X[x]=Xe*b,X[p]=me*E,X[m]=B,c.push(X.x,X.y,X.z),X[x]=0,X[p]=0,X[m]=M>0?1:-1,u.push(X.x,X.y,X.z),h.push(be/_),h.push(1-ie/T),G+=1}}for(let ie=0;ie<T;ie++)for(let me=0;me<_;me++){let be=d+me+W*ie,Xe=d+me+W*(ie+1),K=d+(me+1)+W*(ie+1),ve=d+(me+1)+W*ie;l.push(be,Xe,ve),l.push(Xe,K,ve),ne+=6}o.addGroup(f,ne,D),f+=ne,d+=G}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};var Es=class s extends Ct{constructor(e=1,t=32,n=0,i=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:i},t=Math.max(3,t);let r=[],a=[],o=[],l=[],c=new N,u=new le;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let h=0,d=3;h<=t;h++,d+=3){let f=n+h/t*i;c.x=e*Math.cos(f),c.y=e*Math.sin(f),a.push(c.x,c.y,c.z),o.push(0,0,1),u.x=(a[d]/e+1)/2,u.y=(a[d+1]/e+1)/2,l.push(u.x,u.y)}for(let h=1;h<=t;h++)r.push(h,h+1,0);this.setIndex(r),this.setAttribute("position",new at(a,3)),this.setAttribute("normal",new at(o,3)),this.setAttribute("uv",new at(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.segments,e.thetaStart,e.thetaLength)}},Rn=class s extends Ct{constructor(e=1,t=1,n=1,i=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:i,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;i=Math.floor(i),r=Math.floor(r);let u=[],h=[],d=[],f=[],g=0,x=[],p=n/2,m=0;b(),a===!1&&(e>0&&E(!0),t>0&&E(!1)),this.setIndex(u),this.setAttribute("position",new at(h,3)),this.setAttribute("normal",new at(d,3)),this.setAttribute("uv",new at(f,2));function b(){let S=new N,A=new N,M=0,_=(t-e)/n;for(let T=0;T<=r;T++){let D=[],C=T/r,F=C*(t-e)+e;for(let k=0;k<=i;k++){let P=k/i,B=P*l+o,W=Math.sin(B),Z=Math.cos(B);A.x=F*W,A.y=-C*n+p,A.z=F*Z,h.push(A.x,A.y,A.z),S.set(W,_,Z).normalize(),d.push(S.x,S.y,S.z),f.push(P,1-C),D.push(g++)}x.push(D)}for(let T=0;T<i;T++)for(let D=0;D<r;D++){let C=x[D][T],F=x[D+1][T],k=x[D+1][T+1],P=x[D][T+1];(e>0||D!==0)&&(u.push(C,F,P),M+=3),(t>0||D!==r-1)&&(u.push(F,k,P),M+=3)}c.addGroup(m,M,0),m+=M}function E(S){let A=g,M=new le,_=new N,T=0,D=S===!0?e:t,C=S===!0?1:-1;for(let k=1;k<=i;k++)h.push(0,p*C,0),d.push(0,C,0),f.push(.5,.5),g++;let F=g;for(let k=0;k<=i;k++){let B=k/i*l+o,W=Math.cos(B),Z=Math.sin(B);_.x=D*Z,_.y=p*C,_.z=D*W,h.push(_.x,_.y,_.z),d.push(0,C,0),M.x=W*.5+.5,M.y=Z*.5*C+.5,f.push(M.x,M.y),g++}for(let k=0;k<i;k++){let P=A+k,B=F+k;S===!0?u.push(B,B+1,P):u.push(B+1,B,P),T+=3}c.addGroup(m,T,S===!0?1:2),m+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Tr=class s extends Rn{constructor(e=1,t=1,n=32,i=1,r=!1,a=0,o=Math.PI*2){super(0,e,t,n,i,r,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:i,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(e){return new s(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}};var hn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){De("Curve: .getPoint() not implemented.")}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,i=this.getPoint(0),r=0;t.push(0);for(let a=1;a<=e;a++)n=this.getPoint(a/e),r+=n.distanceTo(i),t.push(r),i=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let n=this.getLengths(),i=0,r=n.length,a;t?a=t:a=e*n[r-1];let o=0,l=r-1,c;for(;o<=l;)if(i=Math.floor(o+(l-o)/2),c=n[i]-a,c<0)o=i+1;else if(c>0)l=i-1;else{l=i;break}if(i=l,n[i]===a)return i/(r-1);let u=n[i],d=n[i+1]-u,f=(a-u)/d;return(i+f)/(r-1)}getTangent(e,t){let i=e-1e-4,r=e+1e-4;i<0&&(i=0),r>1&&(r=1);let a=this.getPoint(i),o=this.getPoint(r),l=t||(a.isVector2?new le:new N);return l.copy(o).sub(a).normalize(),l}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t=!1){let n=new N,i=[],r=[],a=[],o=new N,l=new Ye;for(let f=0;f<=e;f++){let g=f/e;i[f]=this.getTangentAt(g,new N)}r[0]=new N,a[0]=new N;let c=Number.MAX_VALUE,u=Math.abs(i[0].x),h=Math.abs(i[0].y),d=Math.abs(i[0].z);u<=c&&(c=u,n.set(1,0,0)),h<=c&&(c=h,n.set(0,1,0)),d<=c&&n.set(0,0,1),o.crossVectors(i[0],n).normalize(),r[0].crossVectors(i[0],o),a[0].crossVectors(i[0],r[0]);for(let f=1;f<=e;f++){if(r[f]=r[f-1].clone(),a[f]=a[f-1].clone(),o.crossVectors(i[f-1],i[f]),o.length()>Number.EPSILON){o.normalize();let g=Math.acos(je(i[f-1].dot(i[f]),-1,1));r[f].applyMatrix4(l.makeRotationAxis(o,g))}a[f].crossVectors(i[f],r[f])}if(t===!0){let f=Math.acos(je(r[0].dot(r[e]),-1,1));f/=e,i[0].dot(o.crossVectors(r[0],r[e]))>0&&(f=-f);for(let g=1;g<=e;g++)r[g].applyMatrix4(l.makeRotationAxis(i[g],f*g)),a[g].crossVectors(i[g],r[g])}return{tangents:i,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}},Rs=class extends hn{constructor(e=0,t=0,n=1,i=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=i,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(e,t=new le){let n=t,i=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=i;for(;r>i;)r-=i;r<Number.EPSILON&&(a?r=0:r=i),this.aClockwise===!0&&!a&&(r===i?r=-i:r=r-i);let o=this.aStartAngle+e*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let u=Math.cos(this.aRotation),h=Math.sin(this.aRotation),d=l-this.aX,f=c-this.aY;l=d*u-f*h+this.aX,c=d*h+f*u+this.aY}return n.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},no=class extends Rs{constructor(e,t,n,i,r,a){super(e,t,n,n,i,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function Gc(){let s=0,e=0,t=0,n=0;function i(r,a,o,l){s=r,e=o,t=-3*r+3*a-2*o-l,n=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){i(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,u,h){let d=(a-r)/c-(o-r)/(c+u)+(o-a)/u,f=(o-a)/u-(l-a)/(u+h)+(l-o)/h;d*=u,f*=u,i(a,o,d,f)},calc:function(r){let a=r*r,o=a*r;return s+e*r+t*a+n*o}}}var bh=new N,Th=new N,Vl=new Gc,Wl=new Gc,Xl=new Gc,Cs=class extends hn{constructor(e=[],t=!1,n="centripetal",i=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=n,this.tension=i}getPoint(e,t=new N){let n=t,i=this.points,r=i.length,a=(r-(this.closed?0:1))*e,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,u;this.closed||o>0?c=i[(o-1)%r]:(Th.subVectors(i[0],i[1]).add(i[0]),c=Th);let h=i[o%r],d=i[(o+1)%r];if(this.closed||o+2<r?u=i[(o+2)%r]:(bh.subVectors(i[r-1],i[r-2]).add(i[r-1]),u=bh),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,g=Math.pow(c.distanceToSquared(h),f),x=Math.pow(h.distanceToSquared(d),f),p=Math.pow(d.distanceToSquared(u),f);x<1e-4&&(x=1),g<1e-4&&(g=x),p<1e-4&&(p=x),Vl.initNonuniformCatmullRom(c.x,h.x,d.x,u.x,g,x,p),Wl.initNonuniformCatmullRom(c.y,h.y,d.y,u.y,g,x,p),Xl.initNonuniformCatmullRom(c.z,h.z,d.z,u.z,g,x,p)}else this.curveType==="catmullrom"&&(Vl.initCatmullRom(c.x,h.x,d.x,u.x,this.tension),Wl.initCatmullRom(c.y,h.y,d.y,u.y,this.tension),Xl.initCatmullRom(c.z,h.z,d.z,u.z,this.tension));return n.set(Vl.calc(l),Wl.calc(l),Xl.calc(l)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(i.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let i=this.points[t];e.points.push(i.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(new N().fromArray(i))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function Ah(s,e,t,n,i){let r=(n-e)*.5,a=(i-t)*.5,o=s*s,l=s*o;return(2*t-2*n+r+a)*l+(-3*t+3*n-2*r-a)*o+r*s+t}function mp(s,e){let t=1-s;return t*t*e}function gp(s,e){return 2*(1-s)*s*e}function _p(s,e){return s*s*e}function or(s,e,t,n){return mp(s,e)+gp(s,t)+_p(s,n)}function xp(s,e){let t=1-s;return t*t*t*e}function yp(s,e){let t=1-s;return 3*t*t*s*e}function vp(s,e){return 3*(1-s)*s*s*e}function Mp(s,e){return s*s*s*e}function lr(s,e,t,n,i){return xp(s,e)+yp(s,t)+vp(s,n)+Mp(s,i)}var Ar=class extends hn{constructor(e=new le,t=new le,n=new le,i=new le){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=n,this.v3=i}getPoint(e,t=new le){let n=t,i=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(lr(e,i.x,r.x,a.x,o.x),lr(e,i.y,r.y,a.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},io=class extends hn{constructor(e=new N,t=new N,n=new N,i=new N){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=n,this.v3=i}getPoint(e,t=new N){let n=t,i=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(lr(e,i.x,r.x,a.x,o.x),lr(e,i.y,r.y,a.y,o.y),lr(e,i.z,r.z,a.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},wr=class extends hn{constructor(e=new le,t=new le){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new le){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new le){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},so=class extends hn{constructor(e=new N,t=new N){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new N){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new N){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Er=class extends hn{constructor(e=new le,t=new le,n=new le){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new le){let n=t,i=this.v0,r=this.v1,a=this.v2;return n.set(or(e,i.x,r.x,a.x),or(e,i.y,r.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},ro=class extends hn{constructor(e=new N,t=new N,n=new N){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new N){let n=t,i=this.v0,r=this.v1,a=this.v2;return n.set(or(e,i.x,r.x,a.x),or(e,i.y,r.y,a.y),or(e,i.z,r.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Rr=class extends hn{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new le){let n=t,i=this.points,r=(i.length-1)*e,a=Math.floor(r),o=r-a,l=i[a===0?a:a-1],c=i[a],u=i[a>i.length-2?i.length-1:a+1],h=i[a>i.length-3?i.length-1:a+2];return n.set(Ah(o,l.x,c.x,u.x,h.x),Ah(o,l.y,c.y,u.y,h.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(i.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let i=this.points[t];e.points.push(i.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(new le().fromArray(i))}return this}},ec=Object.freeze({__proto__:null,ArcCurve:no,CatmullRomCurve3:Cs,CubicBezierCurve:Ar,CubicBezierCurve3:io,EllipseCurve:Rs,LineCurve:wr,LineCurve3:so,QuadraticBezierCurve:Er,QuadraticBezierCurve3:ro,SplineCurve:Rr}),ao=class extends hn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new ec[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),i=this.getCurveLengths(),r=0;for(;r<i.length;){if(i[r]>=n){let a=i[r]-n,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,t)}r++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,i=this.curves.length;n<i;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let i=0,r=this.curves;i<r.length;i++){let a=r[i],o=a.isEllipseCurve?e*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,l=a.getPoints(o);for(let c=0;c<l.length;c++){let u=l[c];n&&n.equals(u)||(t.push(u),n=u)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let i=e.curves[t];this.curves.push(i.clone())}return this.autoClose=e.autoClose,this.cacheLengths=null,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let i=this.curves[t];e.curves.push(i.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let i=e.curves[t];this.curves.push(new ec[i.type]().fromJSON(i))}return this.cacheLengths=null,this}},zi=class extends ao{constructor(e){super(),this.type="Path",this.currentPoint=new le,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new wr(this.currentPoint.clone(),new le(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,i){let r=new Er(this.currentPoint.clone(),new le(e,t),new le(n,i));return this.curves.push(r),this.currentPoint.set(n,i),this}bezierCurveTo(e,t,n,i,r,a){let o=new Ar(this.currentPoint.clone(),new le(e,t),new le(n,i),new le(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),n=new Rr(t);return this.curves.push(n),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,i,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+o,t+l,n,i,r,a),this}absarc(e,t,n,i,r,a){return this.absellipse(e,t,n,n,i,r,a),this}ellipse(e,t,n,i,r,a,o,l){let c=this.currentPoint.x,u=this.currentPoint.y;return this.absellipse(e+c,t+u,n,i,r,a,o,l),this}absellipse(e,t,n,i,r,a,o,l){let c=new Rs(e,t,n,i,r,a,o,l);if(this.curves.length>0){let h=c.getPoint(0);h.equals(this.currentPoint)||this.lineTo(h.x,h.y)}this.curves.push(c);let u=c.getPoint(1);return this.currentPoint.copy(u),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Cn=class extends zi{constructor(e){super(e),this.uuid=Ln(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,i=this.holes.length;n<i;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let i=e.holes[t];this.holes.push(i.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let i=this.holes[t];e.holes.push(i.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let i=e.holes[t];this.holes.push(new zi().fromJSON(i))}return this}};function Sp(s,e,t=2){let n=e&&e.length,i=n?e[0]*t:s.length,r=Td(s,0,i,t,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(n&&(r=Ep(s,e,r,t)),s.length>80*t){o=s[0],l=s[1];let u=o,h=l;for(let d=t;d<i;d+=t){let f=s[d],g=s[d+1];f<o&&(o=f),g<l&&(l=g),f>u&&(u=f),g>h&&(h=g)}c=Math.max(u-o,h-l),c=c!==0?32767/c:0}return Cr(r,a,t,o,l,c,0),a}function Td(s,e,t,n,i){let r;if(i===Bp(s,e,t,n)>0)for(let a=e;a<t;a+=n)r=wh(a/n|0,s[a],s[a+1],r);else for(let a=t-n;a>=e;a-=n)r=wh(a/n|0,s[a],s[a+1],r);return r&&Is(r,r.next)&&(Pr(r),r=r.next),r}function ki(s,e){if(!s)return s;e||(e=s);let t=s,n;do if(n=!1,!t.steiner&&(Is(t,t.next)||bt(t.prev,t,t.next)===0)){if(Pr(t),t=e=t.prev,t===t.next)break;n=!0}else t=t.next;while(n||t!==e);return e}function Cr(s,e,t,n,i,r,a){if(!s)return;!a&&r&&Lp(s,n,i,r);let o=s;for(;s.prev!==s.next;){let l=s.prev,c=s.next;if(r?Tp(s,n,i,r):bp(s)){e.push(l.i,s.i,c.i),Pr(s),s=c.next,o=c.next;continue}if(s=c,s===o){a?a===1?(s=Ap(ki(s),e),Cr(s,e,t,n,i,r,2)):a===2&&wp(s,e,t,n,i,r):Cr(ki(s),e,t,n,i,r,1);break}}}function bp(s){let e=s.prev,t=s,n=s.next;if(bt(e,t,n)>=0)return!1;let i=e.x,r=t.x,a=n.x,o=e.y,l=t.y,c=n.y,u=Math.min(i,r,a),h=Math.min(o,l,c),d=Math.max(i,r,a),f=Math.max(o,l,c),g=n.next;for(;g!==e;){if(g.x>=u&&g.x<=d&&g.y>=h&&g.y<=f&&ir(i,o,r,l,a,c,g.x,g.y)&&bt(g.prev,g,g.next)>=0)return!1;g=g.next}return!0}function Tp(s,e,t,n){let i=s.prev,r=s,a=s.next;if(bt(i,r,a)>=0)return!1;let o=i.x,l=r.x,c=a.x,u=i.y,h=r.y,d=a.y,f=Math.min(o,l,c),g=Math.min(u,h,d),x=Math.max(o,l,c),p=Math.max(u,h,d),m=tc(f,g,e,t,n),b=tc(x,p,e,t,n),E=s.prevZ,S=s.nextZ;for(;E&&E.z>=m&&S&&S.z<=b;){if(E.x>=f&&E.x<=x&&E.y>=g&&E.y<=p&&E!==i&&E!==a&&ir(o,u,l,h,c,d,E.x,E.y)&&bt(E.prev,E,E.next)>=0||(E=E.prevZ,S.x>=f&&S.x<=x&&S.y>=g&&S.y<=p&&S!==i&&S!==a&&ir(o,u,l,h,c,d,S.x,S.y)&&bt(S.prev,S,S.next)>=0))return!1;S=S.nextZ}for(;E&&E.z>=m;){if(E.x>=f&&E.x<=x&&E.y>=g&&E.y<=p&&E!==i&&E!==a&&ir(o,u,l,h,c,d,E.x,E.y)&&bt(E.prev,E,E.next)>=0)return!1;E=E.prevZ}for(;S&&S.z<=b;){if(S.x>=f&&S.x<=x&&S.y>=g&&S.y<=p&&S!==i&&S!==a&&ir(o,u,l,h,c,d,S.x,S.y)&&bt(S.prev,S,S.next)>=0)return!1;S=S.nextZ}return!0}function Ap(s,e){let t=s;do{let n=t.prev,i=t.next.next;!Is(n,i)&&wd(n,t,t.next,i)&&Ir(n,i)&&Ir(i,n)&&(e.push(n.i,t.i,i.i),Pr(t),Pr(t.next),t=s=i),t=t.next}while(t!==s);return ki(t)}function wp(s,e,t,n,i,r){let a=s;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&Up(a,o)){let l=Ed(a,o);a=ki(a,a.next),l=ki(l,l.next),Cr(a,e,t,n,i,r,0),Cr(l,e,t,n,i,r,0);return}o=o.next}a=a.next}while(a!==s)}function Ep(s,e,t,n){let i=[];for(let r=0,a=e.length;r<a;r++){let o=e[r]*n,l=r<a-1?e[r+1]*n:s.length,c=Td(s,o,l,n,!1);c===c.next&&(c.steiner=!0),i.push(Dp(c))}i.sort(Rp);for(let r=0;r<i.length;r++)t=Cp(i[r],t);return t}function Rp(s,e){let t=s.x-e.x;if(t===0&&(t=s.y-e.y,t===0)){let n=(s.next.y-s.y)/(s.next.x-s.x),i=(e.next.y-e.y)/(e.next.x-e.x);t=n-i}return t}function Cp(s,e){let t=Ip(s,e);if(!t)return e;let n=Ed(t,s);return ki(n,n.next),ki(t,t.next)}function Ip(s,e){let t=e,n=s.x,i=s.y,r=-1/0,a;if(Is(s,t))return t;do{if(Is(s,t.next))return t.next;if(i<=t.y&&i>=t.next.y&&t.next.y!==t.y){let h=t.x+(i-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(h<=n&&h>r&&(r=h,a=t.x<t.next.x?t:t.next,h===n))return a}t=t.next}while(t!==e);if(!a)return null;let o=a,l=a.x,c=a.y,u=1/0;t=a;do{if(n>=t.x&&t.x>=l&&n!==t.x&&Ad(i<c?n:r,i,l,c,i<c?r:n,i,t.x,t.y)){let h=Math.abs(i-t.y)/(n-t.x);Ir(t,s)&&(h<u||h===u&&(t.x>a.x||t.x===a.x&&Pp(a,t)))&&(a=t,u=h)}t=t.next}while(t!==o);return a}function Pp(s,e){return bt(s.prev,s,e.prev)<0&&bt(e.next,s,s.next)<0}function Lp(s,e,t,n){let i=s;do i.z===0&&(i.z=tc(i.x,i.y,e,t,n)),i.prevZ=i.prev,i.nextZ=i.next,i=i.next;while(i!==s);i.prevZ.nextZ=null,i.prevZ=null,Np(i)}function Np(s){let e,t=1;do{let n=s,i;s=null;let r=null;for(e=0;n;){e++;let a=n,o=0;for(let c=0;c<t&&(o++,a=a.nextZ,!!a);c++);let l=t;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(i=n,n=n.nextZ,o--):(i=a,a=a.nextZ,l--),r?r.nextZ=i:s=i,i.prevZ=r,r=i;n=a}r.nextZ=null,t*=2}while(e>1);return s}function tc(s,e,t,n,i){return s=(s-t)*i|0,e=(e-n)*i|0,s=(s|s<<8)&16711935,s=(s|s<<4)&252645135,s=(s|s<<2)&858993459,s=(s|s<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,s|e<<1}function Dp(s){let e=s,t=s;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==s);return t}function Ad(s,e,t,n,i,r,a,o){return(i-a)*(e-o)>=(s-a)*(r-o)&&(s-a)*(n-o)>=(t-a)*(e-o)&&(t-a)*(r-o)>=(i-a)*(n-o)}function ir(s,e,t,n,i,r,a,o){return!(s===a&&e===o)&&Ad(s,e,t,n,i,r,a,o)}function Up(s,e){return s.next.i!==e.i&&s.prev.i!==e.i&&!Fp(s,e)&&(Ir(s,e)&&Ir(e,s)&&Op(s,e)&&(bt(s.prev,s,e.prev)||bt(s,e.prev,e))||Is(s,e)&&bt(s.prev,s,s.next)>0&&bt(e.prev,e,e.next)>0)}function bt(s,e,t){return(e.y-s.y)*(t.x-e.x)-(e.x-s.x)*(t.y-e.y)}function Is(s,e){return s.x===e.x&&s.y===e.y}function wd(s,e,t,n){let i=Oa(bt(s,e,t)),r=Oa(bt(s,e,n)),a=Oa(bt(t,n,s)),o=Oa(bt(t,n,e));return!!(i!==r&&a!==o||i===0&&Fa(s,t,e)||r===0&&Fa(s,n,e)||a===0&&Fa(t,s,n)||o===0&&Fa(t,e,n))}function Fa(s,e,t){return e.x<=Math.max(s.x,t.x)&&e.x>=Math.min(s.x,t.x)&&e.y<=Math.max(s.y,t.y)&&e.y>=Math.min(s.y,t.y)}function Oa(s){return s>0?1:s<0?-1:0}function Fp(s,e){let t=s;do{if(t.i!==s.i&&t.next.i!==s.i&&t.i!==e.i&&t.next.i!==e.i&&wd(t,t.next,s,e))return!0;t=t.next}while(t!==s);return!1}function Ir(s,e){return bt(s.prev,s,s.next)<0?bt(s,e,s.next)>=0&&bt(s,s.prev,e)>=0:bt(s,e,s.prev)<0||bt(s,s.next,e)<0}function Op(s,e){let t=s,n=!1,i=(s.x+e.x)/2,r=(s.y+e.y)/2;do t.y>r!=t.next.y>r&&t.next.y!==t.y&&i<(t.next.x-t.x)*(r-t.y)/(t.next.y-t.y)+t.x&&(n=!n),t=t.next;while(t!==s);return n}function Ed(s,e){let t=nc(s.i,s.x,s.y),n=nc(e.i,e.x,e.y),i=s.next,r=e.prev;return s.next=e,e.prev=s,t.next=i,i.prev=t,n.next=t,t.prev=n,r.next=n,n.prev=r,n}function wh(s,e,t,n){let i=nc(s,e,t);return n?(i.next=n.next,i.prev=n,n.next.prev=i,n.next=i):(i.prev=i,i.next=i),i}function Pr(s){s.next.prev=s.prev,s.prev.next=s.next,s.prevZ&&(s.prevZ.nextZ=s.nextZ),s.nextZ&&(s.nextZ.prevZ=s.prevZ)}function nc(s,e,t){return{i:s,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function Bp(s,e,t,n){let i=0;for(let r=e,a=t-n;r<t;r+=n)i+=(s[a]-s[r])*(s[r+1]+s[a+1]),a=r;return i}var ic=class{static triangulate(e,t,n=2){return Sp(e,t,n)}},Fn=class s{static area(e){let t=e.length,n=0;for(let i=t-1,r=0;r<t;i=r++)n+=e[i].x*e[r].y-e[r].x*e[i].y;return n*.5}static isClockWise(e){return s.area(e)<0}static triangulateShape(e,t){let n=[],i=[],r=[];Eh(e),Rh(n,e);let a=e.length;t.forEach(Eh);for(let l=0;l<t.length;l++)i.push(a),a+=t[l].length,Rh(n,t[l]);let o=ic.triangulate(n,i);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function Eh(s){let e=s.length;e>2&&s[e-1].equals(s[0])&&s.pop()}function Rh(s,e){for(let t=0;t<e.length;t++)s.push(e[t].x),s.push(e[t].y)}var bi=class s extends Ct{constructor(e=new Cn([new le(.5,.5),new le(-.5,.5),new le(-.5,-.5),new le(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let n=this,i=[],r=[];for(let o=0,l=e.length;o<l;o++){let c=e[o];a(c)}this.setAttribute("position",new at(i,3)),this.setAttribute("uv",new at(r,2)),this.computeVertexNormals();function a(o){let l=[],c=t.curveSegments!==void 0?t.curveSegments:12,u=t.steps!==void 0?t.steps:1,h=t.depth!==void 0?t.depth:1,d=t.bevelEnabled!==void 0?t.bevelEnabled:!0,f=t.bevelThickness!==void 0?t.bevelThickness:.2,g=t.bevelSize!==void 0?t.bevelSize:f-.1,x=t.bevelOffset!==void 0?t.bevelOffset:0,p=t.bevelSegments!==void 0?t.bevelSegments:3,m=t.extrudePath,b=t.UVGenerator!==void 0?t.UVGenerator:zp,E,S=!1,A,M,_,T;if(m){E=m.getSpacedPoints(u),S=!0,d=!1;let te=m.isCatmullRomCurve3?m.closed:!1;A=m.computeFrenetFrames(u,te),M=new N,_=new N,T=new N}d||(p=0,f=0,g=0,x=0);let D=o.extractPoints(c),C=D.shape,F=D.holes;!Fn.isClockWise(C)&&(C=C.reverse());for(let te=0,pe=F.length;te<pe;te++){let ce=F[te];Fn.isClockWise(ce)&&(F[te]=ce.reverse())}function P(te){let ce=10000000000000001e-36,we=te[0];for(let ge=1;ge<=te.length;ge++){let Ve=ge%te.length,Ce=te[Ve],Ze=Ce.x-we.x,Je=Ce.y-we.y,et=Ze*Ze+Je*Je,I=Math.max(Math.abs(Ce.x),Math.abs(Ce.y),Math.abs(we.x),Math.abs(we.y)),St=ce*I*I;if(et<=St){te.splice(Ve,1),ge--;continue}we=Ce}}P(C),F.forEach(P);let B=F.length,W=C;for(let te=0;te<B;te++){let pe=F[te];C=C.concat(pe)}function Z(te,pe,ce){return pe||He("ExtrudeGeometry: vec does not exist"),te.clone().addScaledVector(pe,ce)}let G=C.length;function ne(te,pe,ce){let we,ge,Ve,Ce=te.x-pe.x,Ze=te.y-pe.y,Je=ce.x-te.x,et=ce.y-te.y,I=Ce*Ce+Ze*Ze,St=Ce*et-Ze*Je;if(Math.abs(St)>Number.EPSILON){let $e=Math.sqrt(I),ct=Math.sqrt(Je*Je+et*et),fe=pe.x-Ze/$e,vt=pe.y+Ce/$e,Be=ce.x-et/ct,Fe=ce.y+Je/ct,R=((Be-fe)*et-(Fe-vt)*Je)/(Ce*et-Ze*Je);we=fe+Ce*R-te.x,ge=vt+Ze*R-te.y;let y=we*we+ge*ge;if(y<=2)return new le(we,ge);Ve=Math.sqrt(y/2)}else{let $e=!1;Ce>Number.EPSILON?Je>Number.EPSILON&&($e=!0):Ce<-Number.EPSILON?Je<-Number.EPSILON&&($e=!0):Math.sign(Ze)===Math.sign(et)&&($e=!0),$e?(we=-Ze,ge=Ce,Ve=Math.sqrt(I)):(we=Ce,ge=Ze,Ve=Math.sqrt(I/2))}return new le(we/Ve,ge/Ve)}let X=[];for(let te=0,pe=W.length,ce=pe-1,we=te+1;te<pe;te++,ce++,we++)ce===pe&&(ce=0),we===pe&&(we=0),X[te]=ne(W[te],W[ce],W[we]);let ie=[],me,be=X.concat();for(let te=0,pe=B;te<pe;te++){let ce=F[te];me=[];for(let we=0,ge=ce.length,Ve=ge-1,Ce=we+1;we<ge;we++,Ve++,Ce++)Ve===ge&&(Ve=0),Ce===ge&&(Ce=0),me[we]=ne(ce[we],ce[Ve],ce[Ce]);ie.push(me),be=be.concat(me)}let Xe;if(p===0)Xe=Fn.triangulateShape(W,F);else{let te=[],pe=[];for(let ce=0;ce<p;ce++){let we=ce/p,ge=f*Math.cos(we*Math.PI/2),Ve=g*Math.sin(we*Math.PI/2)+x;for(let Ce=0,Ze=W.length;Ce<Ze;Ce++){let Je=Z(W[Ce],X[Ce],Ve);Le(Je.x,Je.y,-ge),we===0&&te.push(Je)}for(let Ce=0,Ze=B;Ce<Ze;Ce++){let Je=F[Ce];me=ie[Ce];let et=[];for(let I=0,St=Je.length;I<St;I++){let $e=Z(Je[I],me[I],Ve);Le($e.x,$e.y,-ge),we===0&&et.push($e)}we===0&&pe.push(et)}}Xe=Fn.triangulateShape(te,pe)}let K=Xe.length,ve=g+x;for(let te=0;te<G;te++){let pe=d?Z(C[te],be[te],ve):C[te];S?(_.copy(A.normals[0]).multiplyScalar(pe.x),M.copy(A.binormals[0]).multiplyScalar(pe.y),T.copy(E[0]).add(_).add(M),Le(T.x,T.y,T.z)):Le(pe.x,pe.y,0)}for(let te=1;te<=u;te++)for(let pe=0;pe<G;pe++){let ce=d?Z(C[pe],be[pe],ve):C[pe];S?(_.copy(A.normals[te]).multiplyScalar(ce.x),M.copy(A.binormals[te]).multiplyScalar(ce.y),T.copy(E[te]).add(_).add(M),Le(T.x,T.y,T.z)):Le(ce.x,ce.y,h/u*te)}for(let te=p-1;te>=0;te--){let pe=te/p,ce=f*Math.cos(pe*Math.PI/2),we=g*Math.sin(pe*Math.PI/2)+x;for(let ge=0,Ve=W.length;ge<Ve;ge++){let Ce=Z(W[ge],X[ge],we);Le(Ce.x,Ce.y,h+ce)}for(let ge=0,Ve=F.length;ge<Ve;ge++){let Ce=F[ge];me=ie[ge];for(let Ze=0,Je=Ce.length;Ze<Je;Ze++){let et=Z(Ce[Ze],me[Ze],we);S?Le(et.x,et.y+E[u-1].y,E[u-1].x+ce):Le(et.x,et.y,h+ce)}}}Ee(),Ue();function Ee(){let te=i.length/3;if(d){let pe=0,ce=G*pe;for(let we=0;we<K;we++){let ge=Xe[we];pt(ge[2]+ce,ge[1]+ce,ge[0]+ce)}pe=u+p*2,ce=G*pe;for(let we=0;we<K;we++){let ge=Xe[we];pt(ge[0]+ce,ge[1]+ce,ge[2]+ce)}}else{for(let pe=0;pe<K;pe++){let ce=Xe[pe];pt(ce[2],ce[1],ce[0])}for(let pe=0;pe<K;pe++){let ce=Xe[pe];pt(ce[0]+G*u,ce[1]+G*u,ce[2]+G*u)}}n.addGroup(te,i.length/3-te,0)}function Ue(){let te=i.length/3,pe=0;de(W,pe),pe+=W.length;for(let ce=0,we=F.length;ce<we;ce++){let ge=F[ce];de(ge,pe),pe+=ge.length}n.addGroup(te,i.length/3-te,1)}function de(te,pe){let ce=te.length;for(;--ce>=0;){let we=ce,ge=ce-1;ge<0&&(ge=te.length-1);for(let Ve=0,Ce=u+p*2;Ve<Ce;Ve++){let Ze=G*Ve,Je=G*(Ve+1),et=pe+we+Ze,I=pe+ge+Ze,St=pe+ge+Je,$e=pe+we+Je;Oe(et,I,St,$e)}}}function Le(te,pe,ce){l.push(te),l.push(pe),l.push(ce)}function pt(te,pe,ce){qe(te),qe(pe),qe(ce);let we=i.length/3,ge=b.generateTopUV(n,i,we-3,we-2,we-1);it(ge[0]),it(ge[1]),it(ge[2])}function Oe(te,pe,ce,we){qe(te),qe(pe),qe(we),qe(pe),qe(ce),qe(we);let ge=i.length/3,Ve=b.generateSideWallUV(n,i,ge-6,ge-3,ge-2,ge-1);it(Ve[0]),it(Ve[1]),it(Ve[3]),it(Ve[1]),it(Ve[2]),it(Ve[3])}function qe(te){i.push(l[te*3+0]),i.push(l[te*3+1]),i.push(l[te*3+2])}function it(te){r.push(te.x),r.push(te.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes,n=this.parameters.options;return kp(t,n,e)}static fromJSON(e,t){let n=[];for(let r=0,a=e.shapes.length;r<a;r++){let o=t[e.shapes[r]];n.push(o)}let i=e.options.extrudePath;return i!==void 0&&(e.options.extrudePath=new ec[i.type]().fromJSON(i)),new s(n,e.options)}},zp={generateTopUV:function(s,e,t,n,i){let r=e[t*3],a=e[t*3+1],o=e[n*3],l=e[n*3+1],c=e[i*3],u=e[i*3+1];return[new le(r,a),new le(o,l),new le(c,u)]},generateSideWallUV:function(s,e,t,n,i,r){let a=e[t*3],o=e[t*3+1],l=e[t*3+2],c=e[n*3],u=e[n*3+1],h=e[n*3+2],d=e[i*3],f=e[i*3+1],g=e[i*3+2],x=e[r*3],p=e[r*3+1],m=e[r*3+2];return Math.abs(o-u)<Math.abs(a-c)?[new le(a,1-l),new le(c,1-h),new le(d,1-g),new le(x,1-m)]:[new le(o,1-l),new le(u,1-h),new le(f,1-g),new le(p,1-m)]}};function kp(s,e,t){if(t.shapes=[],Array.isArray(s))for(let n=0,i=s.length;n<i;n++){let r=s[n];t.shapes.push(r.uuid)}else t.shapes.push(s.uuid);return t.options=Object.assign({},e),e.extrudePath!==void 0&&(t.options.extrudePath=e.extrudePath.toJSON()),t}var Lr=class s extends Ct{constructor(e=1,t=1,n=1,i=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:i};let r=e/2,a=t/2,o=Math.floor(n),l=Math.floor(i),c=o+1,u=l+1,h=e/o,d=t/l,f=[],g=[],x=[],p=[];for(let m=0;m<u;m++){let b=m*d-a;for(let E=0;E<c;E++){let S=E*h-r;g.push(S,-b,0),x.push(0,0,1),p.push(E/o),p.push(1-m/l)}}for(let m=0;m<l;m++)for(let b=0;b<o;b++){let E=b+c*m,S=b+c*(m+1),A=b+1+c*(m+1),M=b+1+c*m;f.push(E,S,M),f.push(S,A,M)}this.setIndex(f),this.setAttribute("position",new at(g,3)),this.setAttribute("normal",new at(x,3)),this.setAttribute("uv",new at(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.width,e.height,e.widthSegments,e.heightSegments)}},Nr=class s extends Ct{constructor(e=.5,t=1,n=32,i=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:i,thetaStart:r,thetaLength:a},n=Math.max(3,n),i=Math.max(1,i);let o=[],l=[],c=[],u=[],h=e,d=(t-e)/i,f=new N,g=new le;for(let x=0;x<=i;x++){for(let p=0;p<=n;p++){let m=r+p/n*a;f.x=h*Math.cos(m),f.y=h*Math.sin(m),l.push(f.x,f.y,f.z),c.push(0,0,1),g.x=(f.x/t+1)/2,g.y=(f.y/t+1)/2,u.push(g.x,g.y)}h+=d}for(let x=0;x<i;x++){let p=x*(n+1);for(let m=0;m<n;m++){let b=m+p,E=b,S=b+n+1,A=b+n+2,M=b+1;o.push(E,S,M),o.push(S,A,M)}}this.setIndex(o),this.setAttribute("position",new at(l,3)),this.setAttribute("normal",new at(c,3)),this.setAttribute("uv",new at(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},Dr=class s extends Ct{constructor(e=new Cn([new le(0,.5),new le(-.5,-.5),new le(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let n=[],i=[],r=[],a=[],o=0,l=0;if(Array.isArray(e)===!1)c(e);else for(let u=0;u<e.length;u++)c(e[u]),this.addGroup(o,l,u),o+=l,l=0;this.setIndex(n),this.setAttribute("position",new at(i,3)),this.setAttribute("normal",new at(r,3)),this.setAttribute("uv",new at(a,2));function c(u){let h=i.length/3,d=u.extractPoints(t),f=d.shape,g=d.holes;Fn.isClockWise(f)===!1&&(f=f.reverse());for(let p=0,m=g.length;p<m;p++){let b=g[p];Fn.isClockWise(b)===!0&&(g[p]=b.reverse())}let x=Fn.triangulateShape(f,g);for(let p=0,m=g.length;p<m;p++){let b=g[p];f=f.concat(b)}for(let p=0,m=f.length;p<m;p++){let b=f[p];i.push(b.x,b.y,0),r.push(0,0,1),a.push(b.x,b.y)}for(let p=0,m=x.length;p<m;p++){let b=x[p],E=b[0]+h,S=b[1]+h,A=b[2]+h;n.push(E,S,A),l+=3}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes;return Gp(t,e)}static fromJSON(e,t){let n=[];for(let i=0,r=e.shapes.length;i<r;i++){let a=t[e.shapes[i]];n.push(a)}return new s(n,e.curveSegments)}};function Gp(s,e){if(e.shapes=[],Array.isArray(s))for(let t=0,n=s.length;t<n;t++){let i=s[t];e.shapes.push(i.uuid)}else e.shapes.push(s.uuid);return e}var Ur=class s extends Ct{constructor(e=1,t=32,n=16,i=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:i,phiLength:r,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,u=[],h=new N,d=new N,f=[],g=[],x=[],p=[];for(let m=0;m<=n;m++){let b=[],E=m/n,S=a+E*o,A=e*Math.cos(S),M=Math.sqrt(e*e-A*A),_=0;m===0&&a===0?_=.5/t:m===n&&l===Math.PI&&(_=-.5/t);for(let T=0;T<=t;T++){let D=T/t,C=i+D*r;h.x=-M*Math.cos(C),h.y=A,h.z=M*Math.sin(C),g.push(h.x,h.y,h.z),d.copy(h).normalize(),x.push(d.x,d.y,d.z),p.push(D+_,1-E),b.push(c++)}u.push(b)}for(let m=0;m<n;m++)for(let b=0;b<t;b++){let E=u[m][b+1],S=u[m][b],A=u[m+1][b],M=u[m+1][b+1];(m!==0||a>0)&&f.push(E,S,M),(m!==n-1||l<Math.PI)&&f.push(S,A,M)}this.setIndex(f),this.setAttribute("position",new at(g,3)),this.setAttribute("normal",new at(x,3)),this.setAttribute("uv",new at(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var Fr=class s extends Ct{constructor(e=1,t=.4,n=12,i=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:i,arc:r,thetaStart:a,thetaLength:o},n=Math.floor(n),i=Math.floor(i);let l=[],c=[],u=[],h=[],d=new N,f=new N,g=new N;for(let x=0;x<=n;x++){let p=a+x/n*o;for(let m=0;m<=i;m++){let b=m/i*r;f.x=(e+t*Math.cos(p))*Math.cos(b),f.y=(e+t*Math.cos(p))*Math.sin(b),f.z=t*Math.sin(p),c.push(f.x,f.y,f.z),d.x=e*Math.cos(b),d.y=e*Math.sin(b),g.subVectors(f,d).normalize(),u.push(g.x,g.y,g.z),h.push(m/i),h.push(x/n)}}for(let x=1;x<=n;x++)for(let p=1;p<=i;p++){let m=(i+1)*x+p-1,b=(i+1)*(x-1)+p-1,E=(i+1)*(x-1)+p,S=(i+1)*x+p;l.push(m,b,S),l.push(b,E,S)}this.setIndex(l),this.setAttribute("position",new at(c,3)),this.setAttribute("normal",new at(u,3)),this.setAttribute("uv",new at(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc,e.thetaStart,e.thetaLength)}};function Ki(s){let e={};for(let t in s){e[t]={};for(let n in s[t]){let i=s[t][n];if(Ch(i))i.isRenderTargetTexture?(De("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=i.clone();else if(Array.isArray(i))if(Ch(i[0])){let r=[];for(let a=0,o=i.length;a<o;a++)r[a]=i[a].clone();e[t][n]=r}else e[t][n]=i.slice();else e[t][n]=i}}return e}function qt(s){let e={};for(let t=0;t<s.length;t++){let n=Ki(s[t]);for(let i in n)e[i]=n[i]}return e}function Ch(s){return s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)}function Hp(s){let e=[];for(let t=0;t<s.length;t++)e.push(s[t].clone());return e}function Hc(s){let e=s.getRenderTarget();return e===null?s.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:tt.workingColorSpace}var Rd={clone:Ki,merge:qt},Vp=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Wp=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Gn=class extends nn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Vp,this.fragmentShader=Wp,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Ki(e.uniforms),this.uniformsGroups=Hp(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let i in this.uniforms){let a=this.uniforms[i].value;a&&a.isTexture?t.uniforms[i]={type:"t",value:a.toJSON(e).uuid}:a&&a.isColor?t.uniforms[i]={type:"c",value:a.getHex()}:a&&a.isVector2?t.uniforms[i]={type:"v2",value:a.toArray()}:a&&a.isVector3?t.uniforms[i]={type:"v3",value:a.toArray()}:a&&a.isVector4?t.uniforms[i]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?t.uniforms[i]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?t.uniforms[i]={type:"m4",value:a.toArray()}:t.uniforms[i]={value:a}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let i in this.extensions)this.extensions[i]===!0&&(n[i]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let i=e.uniforms[n];switch(this.uniforms[n]={},i.type){case"t":this.uniforms[n].value=t[i.value]||null;break;case"c":this.uniforms[n].value=new Ge().setHex(i.value);break;case"v2":this.uniforms[n].value=new le().fromArray(i.value);break;case"v3":this.uniforms[n].value=new N().fromArray(i.value);break;case"v4":this.uniforms[n].value=new lt().fromArray(i.value);break;case"m3":this.uniforms[n].value=new Ke().fromArray(i.value);break;case"m4":this.uniforms[n].value=new Ye().fromArray(i.value);break;default:this.uniforms[n].value=i.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},oo=class extends Gn{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},_n=class extends nn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ge(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ge(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=il,this.normalScale=new le(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new ri,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},$t=class extends _n{constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new le(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new Ge(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new Ge(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new Ge(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(e){this._diffuseRoughness>0!=e>0&&this.version++,this._diffuseRoughness=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get reflectivity(){return je(2.5*(this.ior-1)/(this.ior+1),0,1)}set reflectivity(e){this.ior=(1+.4*e)/(1-.4*e)}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(e){this._retroreflectivity>0!=e>0&&this.version++,this._retroreflectivity=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}get iridescenceThicknessRange(){return mn('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(e){mn('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=e[0],this.iridescenceThicknessMaximum=e[1]}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.diffuseRoughness=e.diffuseRoughness,this.diffuseRoughnessMap=e.diffuseRoughnessMap,this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum,this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.retroreflectivity=e.retroreflectivity,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}};var lo=class extends nn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=hd,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},co=class extends nn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function vi(s,e){return!s||s.constructor===e?s:typeof e.BYTES_PER_ELEMENT=="number"?new e(s):Array.prototype.slice.call(s)}function sr(s){return s!==void 0&&s.inTangents!==void 0&&s.outTangents!==void 0}function Xp(s){function e(i,r){return s[i]-s[r]}let t=s.length,n=new Array(t);for(let i=0;i!==t;++i)n[i]=i;return n.sort(e),n}function Ih(s,e,t){let n=s.length,i=new s.constructor(n);for(let r=0,a=0;a!==n;++r){let o=t[r]*e;for(let l=0;l!==e;++l)i[a++]=s[o+l]}return i}function qp(s,e,t,n){let i=1,r=s[0];for(;r!==void 0&&r[n]===void 0;)r=s[i++];if(r===void 0)return;let a=r[n];if(a!==void 0)if(Array.isArray(a))do a=r[n],a!==void 0&&(e.push(r.time),t.push(...a)),r=s[i++];while(r!==void 0);else if(a.toArray!==void 0)do a=r[n],a!==void 0&&(e.push(r.time),a.toArray(t,t.length)),r=s[i++];while(r!==void 0);else do a=r[n],a!==void 0&&(e.push(r.time),t.push(a)),r=s[i++];while(r!==void 0)}var Hn=class{constructor(e,t,n,i){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,i=t[n],r=t[n-1];n:{e:{let a;t:{i:if(!(e<i)){for(let o=n+2;;){if(i===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=i,i=t[++n],e<i)break e}a=t.length;break t}if(!(e>=r)){let o=t[1];e<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(i=r,r=t[--n-1],e>=r)break e}a=n,n=0;break t}break n}for(;n<a;){let o=n+a>>>1;e<t[o]?a=o:n=o+1}if(i=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,i)}return this.interpolate_(n,r,e,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i;for(let a=0;a!==i;++a)t[a]=n[r+a];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},uo=class extends Hn{constructor(e,t,n,i){super(e,t,n,i),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Jl,endingEnd:Jl}}intervalChanged_(e,t,n){let i=this.parameterPositions,r=e-2,a=e+1,o=i[r],l=i[a];if(o===void 0)switch(this.getSettings_().endingStart){case $l:r=e,o=2*t-n;break;case jl:r=i.length-2,o=t+i[r]-i[r+1];break;default:r=e,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case $l:a=e,l=2*n-t;break;case jl:a=1,l=n+i[1]-i[0];break;default:a=e-1,l=t}let c=(n-t)*.5,u=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(l-n),this._offsetPrev=r*u,this._offsetNext=a*u}interpolate_(e,t,n,i){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,u=this._offsetPrev,h=this._offsetNext,d=this._weightPrev,f=this._weightNext,g=(n-t)/(i-t),x=g*g,p=x*g,m=-d*p+2*d*x-d*g,b=(1+d)*p+(-1.5-2*d)*x+(-.5+d)*g+1,E=(-1-f)*p+(1.5+f)*x+.5*g,S=f*p-f*x;for(let A=0;A!==o;++A)r[A]=m*a[u+A]+b*a[c+A]+E*a[l+A]+S*a[h+A];return r}},ho=class extends Hn{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,u=(n-t)/(i-t),h=1-u;for(let d=0;d!==o;++d)r[d]=a[c+d]*h+a[l+d]*u;return r}},fo=class extends Hn{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e){return this.copySampleValue_(e-1)}},po=class extends Hn{interpolate_(e,t,n,i){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,u=this.inTangents,h=this.outTangents;if(!u||!h){let g=(n-t)/(i-t),x=1-g;for(let p=0;p!==o;++p)r[p]=a[c+p]*x+a[l+p]*g;return r}let d=o*2,f=e-1;for(let g=0;g!==o;++g){let x=a[c+g],p=a[l+g],m=f*d+g*2,b=h[m],E=h[m+1],S=e*d+g*2,A=u[S],M=u[S+1],_=Kp(n,t,b,A,i);r[g]=Cd(_,x,E,M,p)}return r}};function Cd(s,e,t,n,i){let r=1-s;return r*r*r*e+3*r*r*s*t+3*r*s*s*n+s*s*s*i}function Yp(s,e,t,n,i){let r=1-s;return 3*r*r*(t-e)+6*r*s*(n-t)+3*s*s*(i-n)}function Kp(s,e,t,n,i){let r=(s-e)/(i-e);for(let a=0;a<8;a++){let o=Cd(r,e,t,n,i)-s;if(Math.abs(o)<1e-10)break;let l=Yp(r,e,t,n,i);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var sn=class{constructor(e,t,n,i){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=vi(t,this.TimeBufferType),this.values=vi(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:vi(e.times,Array),values:vi(e.values,Array)};let i=e.getInterpolation();i!==e.DefaultInterpolation&&(n.interpolation=i),sr(e.settings)&&(n.settings={inTangents:vi(e.settings.inTangents,Array),outTangents:vi(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new fo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new ho(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new uo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new po(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Ui:t=this.InterpolantFactoryMethodDiscrete;break;case Fi:t=this.InterpolantFactoryMethodLinear;break;case Ga:t=this.InterpolantFactoryMethodSmooth;break;case Zl:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return De("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Ui;case this.InterpolantFactoryMethodLinear:return Fi;case this.InterpolantFactoryMethodSmooth:return Ga;case this.InterpolantFactoryMethodBezier:return Zl}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]+=e;sr(this.settings)&&(Ph(this.settings.inTangents,e),Ph(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]*=e;sr(this.settings)&&(Lh(this.settings.inTangents,e),Lh(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,i=n.length,r=0,a=i-1;for(;r!==i&&n[r]<e;)++r;for(;a!==-1&&n[a]>t;)--a;if(++a,r!==0||a!==i){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(He("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,i=this.values,r=n.length;r===0&&(He("KeyframeTrack: Track is empty.",this),e=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){He("KeyframeTrack: Time is not a valid number.",this,o,l),e=!1;break}if(a!==null&&a>l){He("KeyframeTrack: Out of order keys.",this,o,l,a),e=!1;break}a=l}if(i!==void 0&&Lf(i))for(let o=0,l=i.length;o!==l;++o){let c=i[o];if(isNaN(c)){He("KeyframeTrack: Value is not a valid number.",this,o,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===Ga,r=e.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=e[o],u=e[o+1];if(c!==u&&(o!==1||c!==e[0]))if(i)l=!0;else{let h=o*n,d=h-n,f=h+n;for(let g=0;g!==n;++g){let x=t[h+g];if(x!==t[d+g]||x!==t[f+g]){l=!0;break}}}if(l){if(o!==a){e[a]=e[o];let h=o*n,d=a*n;for(let f=0;f!==n;++f)t[d+f]=t[h+f]}++a}}if(r>0){e[a]=e[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)t[l+c]=t[o+c];++a}return a!==e.length?(this.times=e.slice(0,a),this.values=t.slice(0,a*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,i=new n(this.name,e,t);return i.createInterpolant=this.createInterpolant,sr(this.settings)&&(i.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),i}};function Ph(s,e){for(let t=0,n=s.length;t!==n;t+=2)s[t]+=e}function Lh(s,e){for(let t=0,n=s.length;t!==n;t+=2)s[t]*=e}sn.prototype.ValueTypeName="";sn.prototype.TimeBufferType=Float32Array;sn.prototype.ValueBufferType=Float32Array;sn.prototype.DefaultInterpolation=Fi;var li=class extends sn{constructor(e,t,n){super(e,t,n)}};li.prototype.ValueTypeName="bool";li.prototype.ValueBufferType=Array;li.prototype.DefaultInterpolation=Ui;li.prototype.InterpolantFactoryMethodLinear=void 0;li.prototype.InterpolantFactoryMethodSmooth=void 0;var Or=class extends sn{constructor(e,t,n,i){super(e,t,n,i)}};Or.prototype.ValueTypeName="color";var ci=class extends sn{constructor(e,t,n,i){super(e,t,n,i)}};ci.prototype.ValueTypeName="number";var mo=class extends Hn{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-t)/(i-t),c=e*o;for(let u=c+o;c!==u;c+=4)Pt.slerpFlat(r,0,a,c-o,a,c,l);return r}},ui=class extends sn{constructor(e,t,n,i){super(e,t,n,i)}InterpolantFactoryMethodLinear(e){return new mo(this.times,this.values,this.getValueSize(),e)}};ui.prototype.ValueTypeName="quaternion";ui.prototype.InterpolantFactoryMethodSmooth=void 0;var hi=class extends sn{constructor(e,t,n){super(e,t,n)}};hi.prototype.ValueTypeName="string";hi.prototype.ValueBufferType=Array;hi.prototype.DefaultInterpolation=Ui;hi.prototype.InterpolantFactoryMethodLinear=void 0;hi.prototype.InterpolantFactoryMethodSmooth=void 0;var Ti=class extends sn{constructor(e,t,n,i){super(e,t,n,i)}};Ti.prototype.ValueTypeName="vector";var Br=class{constructor(e="",t=-1,n=[],i=ud){this.name=e,this.tracks=n,this.duration=t,this.blendMode=i,this.uuid=Ln(),this.userData={},this.duration<0&&this.resetDuration()}static parse(e){let t=[],n=e.tracks,i=1/(e.fps||1);for(let a=0,o=n.length;a!==o;++a)t.push(Jp(n[a]).scale(i));let r=new this(e.name,e.duration,t,e.blendMode);return r.uuid=e.uuid,r.userData=JSON.parse(e.userData||"{}"),r}static toJSON(e){let t=[],n=e.tracks,i={name:e.name,duration:e.duration,tracks:t,uuid:e.uuid,blendMode:e.blendMode,userData:JSON.stringify(e.userData)};for(let r=0,a=n.length;r!==a;++r)t.push(sn.toJSON(n[r]));return i}static CreateFromMorphTargetSequence(e,t,n,i){let r=t.length,a=[];for(let o=0;o<r;o++){let l=[],c=[];l.push((o+r-1)%r,o,(o+1)%r),c.push(0,1,0);let u=Xp(l);l=Ih(l,1,u),c=Ih(c,1,u),!i&&l[0]===0&&(l.push(r),c.push(c[0])),a.push(new ci(".morphTargetInfluences["+t[o].name+"]",l,c).scale(1/n))}return new this(e,-1,a)}static findByName(e,t){let n=e;if(!Array.isArray(e)){let i=e;n=i.geometry&&i.geometry.animations||i.animations}for(let i=0;i<n.length;i++)if(n[i].name===t)return n[i];return null}static CreateClipsFromMorphTargetSequences(e,t,n){let i={},r=/^([\w-]*?)([\d]+)$/;for(let o=0,l=e.length;o<l;o++){let c=e[o],u=c.name.match(r);if(u&&u.length>1){let h=u[1],d=i[h];d||(i[h]=d=[]),d.push(c)}}let a=[];for(let o in i)a.push(this.CreateFromMorphTargetSequence(o,i[o],t,n));return a}resetDuration(){let e=this.tracks,t=0;for(let n=0,i=e.length;n!==i;++n){let r=this.tracks[n];t=Math.max(t,r.times[r.times.length-1])}return this.duration=t,this}trim(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].trim(0,this.duration);return this}validate(){let e=!0;for(let t=0;t<this.tracks.length;t++)e=e&&this.tracks[t].validate();return e}optimize(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].optimize();return this}clone(){let e=[];for(let n=0;n<this.tracks.length;n++)e.push(this.tracks[n].clone());let t=new this.constructor(this.name,this.duration,e,this.blendMode);return t.userData=JSON.parse(JSON.stringify(this.userData)),t}toJSON(){return this.constructor.toJSON(this)}};function Zp(s){switch(s.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return ci;case"vector":case"vector2":case"vector3":case"vector4":return Ti;case"color":return Or;case"quaternion":return ui;case"bool":case"boolean":return li;case"string":return hi}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+s)}function Jp(s){if(s.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let e=Zp(s.type);if(s.times===void 0){let n=[],i=[];qp(s.keys,n,i,"value"),s.times=n,s.values=i}let t;return e.parse!==void 0?t=e.parse(s):t=new e(s.name,s.times,s.values,s.interpolation),sr(s.settings)&&(t.settings={inTangents:vi(s.settings.inTangents,Float32Array),outTangents:vi(s.settings.outTangents,Float32Array)}),t}var On={enabled:!1,files:{},add:function(s,e){this.enabled!==!1&&(Nh(s)||(this.files[s]=e))},get:function(s){if(this.enabled!==!1&&!Nh(s))return this.files[s]},remove:function(s){delete this.files[s]},clear:function(){this.files={}}};function Nh(s){try{let e=s.slice(s.indexOf(":")+1);return new URL(e).protocol==="blob:"}catch{return!1}}var go=class{constructor(e,t,n){let i=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(u){o++,r===!1&&i.onStart!==void 0&&i.onStart(u,a,o),r=!0},this.itemEnd=function(u){a++,i.onProgress!==void 0&&i.onProgress(u,a,o),a===o&&(r=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(u){i.onError!==void 0&&i.onError(u)},this.resolveURL=function(u){return u=u.normalize("NFC"),l?l(u):u},this.setURLModifier=function(u){return l=u,this},this.addHandler=function(u,h){return c.push(u,h),this},this.removeHandler=function(u){let h=c.indexOf(u);return h!==-1&&c.splice(h,2),this},this.getHandler=function(u){for(let h=0,d=c.length;h<d;h+=2){let f=c[h],g=c[h+1];if(f.global&&(f.lastIndex=0),f.test(u))return g}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Id=new go,Vn=class{constructor(e){this.manager=e!==void 0?e:Id,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(i,r){n.load(e,i,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Vn.DEFAULT_MATERIAL_NAME="__DEFAULT";var ii={},sc=class extends Error{constructor(e,t){super(e),this.response=t}},Ps=class extends Vn{constructor(e){super(e),this.mimeType="",this.responseType="",this._abortController=new AbortController}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=On.get(`file:${e}`);if(r!==void 0){this.manager.itemStart(e),setTimeout(()=>{t&&t(r),this.manager.itemEnd(e)},0);return}if(ii[e]!==void 0){ii[e].push({onLoad:t,onProgress:n,onError:i});return}ii[e]=[],ii[e].push({onLoad:t,onProgress:n,onError:i});let a=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",priority:this.priority,cache:this.cache,signal:typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),o=this.mimeType,l=this.responseType;fetch(a).then(c=>{if(c.status===200||c.status===0){if(c.status===0&&De("FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||c.body===void 0||c.body.getReader===void 0)return c;let u=ii[e],h=c.body.getReader(),d=c.headers.get("X-File-Size")||c.headers.get("Content-Length"),f=d?parseInt(d):0,g=f!==0,x=0,p=new ReadableStream({start(m){b();function b(){h.read().then(({done:E,value:S})=>{if(E)m.close();else{x+=S.byteLength;let A=new ProgressEvent("progress",{lengthComputable:g,loaded:x,total:f});for(let M=0,_=u.length;M<_;M++){let T=u[M];T.onProgress&&T.onProgress(A)}m.enqueue(S),b()}},E=>{m.error(E)})}}});return new Response(p)}else throw new sc(`fetch for "${c.url}" responded with ${c.status}: ${c.statusText}`,c)}).then(c=>{switch(l){case"arraybuffer":return c.arrayBuffer();case"blob":return c.blob();case"document":return c.text().then(u=>new DOMParser().parseFromString(u,o));case"json":return c.json();default:if(o==="")return c.text();{let h=/charset="?([^;"\s]*)"?/i.exec(o),d=h&&h[1]?h[1].toLowerCase():void 0,f=new TextDecoder(d);return c.arrayBuffer().then(g=>f.decode(g))}}}).then(c=>{On.add(`file:${e}`,c);let u=ii[e];delete ii[e];for(let h=0,d=u.length;h<d;h++){let f=u[h];f.onLoad&&f.onLoad(c)}}).catch(c=>{let u=ii[e];if(u===void 0)throw this.manager.itemError(e),c;delete ii[e];for(let h=0,d=u.length;h<d;h++){let f=u[h];f.onError&&f.onError(c)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}};var os=new WeakMap,_o=class extends Vn{constructor(e){super(e)}load(e,t,n,i){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,a=On.get(`image:${e}`);if(a!==void 0){if(a.complete===!0)r.manager.itemStart(e),setTimeout(function(){t&&t(a),r.manager.itemEnd(e)},0);else{let h=os.get(a);h===void 0&&(h=[],os.set(a,h)),h.push({onLoad:t,onError:i})}return a}let o=ps("img");function l(){u(),t&&t(this);let h=os.get(this)||[];for(let d=0;d<h.length;d++){let f=h[d];f.onLoad&&f.onLoad(this)}os.delete(this),r.manager.itemEnd(e)}function c(h){u(),i&&i(h),On.remove(`image:${e}`);let d=os.get(this)||[];for(let f=0;f<d.length;f++){let g=d[f];g.onError&&g.onError(h)}os.delete(this),r.manager.itemError(e),r.manager.itemEnd(e)}function u(){o.removeEventListener("load",l,!1),o.removeEventListener("error",c,!1)}return o.addEventListener("load",l,!1),o.addEventListener("error",c,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),On.add(`image:${e}`,o),r.manager.itemStart(e),o.fetchPriority=this.priority,o.src=e,o}};var zr=class extends Vn{constructor(e){super(e)}load(e,t,n,i){let r=new Ut,a=new _o(this.manager);return a.setPriority(this.priority),a.setCache(this.cache),a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(e,function(o){r.image=o,r.needsUpdate=!0,t!==void 0&&t(r)},n,i),r}},Gi=class extends Et{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Ge(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},kr=class extends Gi{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Et.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ge(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},ql=new Ye,Dh=new N,Uh=new N,Ls=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new le(512,512),this.mapType=rn,this.map=null,this.mapPass=null,this.matrix=new Ye,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Si,this._frameExtents=new le(1,1),this._viewportCount=1,this._viewports=[new lt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;Dh.setFromMatrixPosition(e.matrixWorld),t.position.copy(Dh),Uh.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Uh),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,i){ql.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(ql,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,a=i?i.z/r.x:1,o=i?i.w/r.y:1,l=i?i.x/r.x:0,c=i?i.y/r.y:0;e.coordinateSystem===fs||e.reversedDepth?t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(ql)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},Ba=new N,za=new Pt,Un=new N,Gr=class extends Et{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ye,this.projectionMatrix=new Ye,this.projectionMatrixInverse=new Ye,this.coordinateSystem=pn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(Ba,za,Un),Un.x===1&&Un.y===1&&Un.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Ba,za,Un.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){let i=super.updateWorldMatrix(e,t,n);return this.matrixWorld.decompose(Ba,za,Un),Un.x===1&&Un.y===1&&Un.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Ba,za,Un.set(1,1,1)).invert(),i}clone(){return new this.constructor().copy(this)}},yi=new N,Fh=new le,Oh=new le,Nt=class extends Gr{constructor(e=50,t=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=Oi*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(rr*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return Oi*2*Math.atan(Math.tan(rr*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){yi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(yi.x,yi.y).multiplyScalar(-e/yi.z),yi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(yi.x,yi.y).multiplyScalar(-e/yi.z)}getViewSize(e,t){return this.getViewBounds(e,Fh,Oh),t.subVectors(Oh,Fh)}setViewOffset(e,t,n,i,r,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(rr*.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,r=-.5*i,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*i/l,t-=a.offsetY*n/c,i*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+i,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},rc=class extends Ls{constructor(){super(new Nt(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(e){let t=this.camera,n=Oi*2*e.angle*this.focus,i=this.mapSize.width/this.mapSize.height*this.aspect,r=e.distance||t.far;(n!==t.fov||i!==t.aspect||r!==t.far)&&(t.fov=n,t.aspect=i,t.far=r,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this.aspect=e.aspect,this}toJSON(){let e=super.toJSON();return e.focus=this.focus,e.aspect=this.aspect,e}},Hr=class extends Gi{constructor(e,t,n=0,i=Math.PI/3,r=0,a=2){super(e,t),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(Et.DEFAULT_UP),this.updateMatrix(),this.target=new Et,this.distance=n,this.angle=i,this.penumbra=r,this.decay=a,this.map=null,this.shadow=new rc}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.map=e.map,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.angle=this.angle,t.object.decay=this.decay,t.object.penumbra=this.penumbra,t.object.target=this.target.uuid,this.map&&this.map.isTexture&&(t.object.map=this.map.toJSON(e).uuid),t.object.shadow=this.shadow.toJSON(),t}},ac=class extends Ls{constructor(){super(new Nt(90,1,.5,500)),this.isPointLightShadow=!0}},Vr=class extends Gi{constructor(e,t,n=0,i=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=i,this.shadow=new ac}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},Hi=class extends Gr{constructor(e=-1,t=1,n=1,i=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=i,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,i,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,r=n-e,a=n+e,o=i+t,l=i-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,u=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=u*this.view.offsetY,l=o-u*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},oc=class extends Ls{constructor(){super(new Hi(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Vi=class extends Gi{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Et.DEFAULT_UP),this.updateMatrix(),this.target=new Et,this.shadow=new oc}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var di=class{static extractUrlBase(e){let t=e.lastIndexOf("/");return t===-1?"./":e.slice(0,t+1)}static resolveURL(e,t){return typeof e!="string"||e===""?"":(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}};var Yl=new WeakMap,Wr=class extends Vn{constructor(e){super(e),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&De("ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&De("ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(e){return this.options=e,this}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,a=On.get(`image-bitmap:${e}`);if(a!==void 0){if(r.manager.itemStart(e),a.then){a.then(c=>{Yl.has(a)===!0?(i&&i(Yl.get(a)),r.manager.itemError(e),r.manager.itemEnd(e)):(t&&t(c),r.manager.itemEnd(e))});return}setTimeout(function(){t&&t(a),r.manager.itemEnd(e)},0);return}let o={};o.credentials=this.withCredentials||this.crossOrigin!=="anonymous"?"include":"same-origin",o.headers=this.requestHeader,o.priority=this.priority,o.cache=this.cache,o.signal=typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let l=fetch(e,o).then(function(c){return c.blob()}).then(function(c){return createImageBitmap(c,Object.assign({},r.options,{colorSpaceConversion:"none"}))}).then(function(c){return On.add(`image-bitmap:${e}`,c),t&&t(c),r.manager.itemEnd(e),c}).catch(function(c){i&&i(c),Yl.set(l,c),On.remove(`image-bitmap:${e}`),r.manager.itemError(e),r.manager.itemEnd(e)});On.add(`image-bitmap:${e}`,l),r.manager.itemStart(e)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}};var ls=-90,cs=1,Ns=class extends Et{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let i=new Nt(ls,cs,e,t);i.layers=this.layers,this.add(i);let r=new Nt(ls,cs,e,t);r.layers=this.layers,this.add(r);let a=new Nt(ls,cs,e,t);a.layers=this.layers,this.add(a);let o=new Nt(ls,cs,e,t);o.layers=this.layers,this.add(o);let l=new Nt(ls,cs,e,t);l.layers=this.layers,this.add(l);let c=new Nt(ls,cs,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,i,r,a,o,l]=t;for(let c of t)this.remove(c);if(e===pn)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===fs)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:i}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,u]=this.children,h=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;let x=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let p=!1;e.isWebGLRenderer===!0?p=e.state.buffers.depth.getReversed():p=e.reversedDepthBuffer,e.setRenderTarget(n,0,i),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(n,1,i),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,i),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,i),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(n,4,i),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=x,e.setRenderTarget(n,5,i),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,u),e.setRenderTarget(h,d,f),e.xr.enabled=g,n.texture.needsPMREMUpdate=!0}},xo=class extends Nt{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}};var Vc="\\[\\]\\.:\\/",$p=new RegExp("["+Vc+"]","g"),Wc="[^"+Vc+"]",jp="[^"+Vc.replace("\\.","")+"]",Qp=/((?:WC+[\/:])*)/.source.replace("WC",Wc),em=/(WCOD+)?/.source.replace("WCOD",jp),tm=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Wc),nm=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Wc),im=new RegExp("^"+Qp+em+tm+nm+"$"),sm=["material","materials","bones","map"],ka=["__proto__","constructor","prototype"],lc=class{constructor(e,t,n){let i=n||gt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,i)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];i!==void 0&&i.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,r=n.length;i!==r;++i)n[i].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},gt=class s{constructor(e,t,n){this.path=t,this.parsedPath=n||s.parseTrackName(t),this.node=s.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new s.Composite(e,t,n):new s(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace($p,"")}static parseTrackName(e){let t=im.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let r=n.nodeName.substring(i+1);sm.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,i),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===t||o.uuid===t)return o;let l=n(o.children);if(l)return l}return null},i=n(e.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)e[t++]=n[i]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,i=t.propertyName,r=t.propertyIndex;if(e||(e=s.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){De("PropertyBinding: No target node found for track: "+this.path+".");return}if(ka.includes(n)||ka.includes(t.objectIndex)||ka.includes(i)||ka.includes(r)){He("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){He("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){He("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){He("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let u=0;u<e.length;u++)if(e[u].name===c){c=u;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){He("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){He("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){He("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){He("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let a=e[i];if(a===void 0){let c=t.nodeName;He("PropertyBinding: Trying to update property for track: "+c+"."+i+" but it wasn't found.",e);return}let o=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?o=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(i==="morphTargetInfluences"){if(!e.geometry){He("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){He("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}if(a[r]===void 0){He("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",e);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=i;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};gt.Composite=lc;gt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};gt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};gt.prototype.GetterByBindingType=[gt.prototype._getValue_direct,gt.prototype._getValue_array,gt.prototype._getValue_arrayElement,gt.prototype._getValue_toArray];gt.prototype.SetterByBindingTypeAndVersioning=[[gt.prototype._setValue_direct,gt.prototype._setValue_direct_setNeedsUpdate,gt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[gt.prototype._setValue_array,gt.prototype._setValue_array_setNeedsUpdate,gt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[gt.prototype._setValue_arrayElement,gt.prototype._setValue_arrayElement_setNeedsUpdate,gt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[gt.prototype._setValue_fromArray,gt.prototype._setValue_fromArray_setNeedsUpdate,gt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var yy=new Float32Array(1);var Bh=new Ye,Xr=class{constructor(e,t,n=0,i=1/0){this.ray=new Mi(e,t),this.near=n,this.far=i,this.camera=null,this.layers=new _s,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):He("Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return Bh.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Bh),this}intersectObject(e,t=!0,n=[]){return cc(e,this,n,t),n.sort(zh),n}intersectObjects(e,t=!0,n=[]){for(let i=0,r=e.length;i<r;i++)cc(e[i],this,n,t);return n.sort(zh),n}};function zh(s,e){return s.distance-e.distance}function cc(s,e,t,n){let i=!0;if(s.layers.test(e.layers)&&s.raycast(e,t)===!1&&(i=!1),i===!0&&n===!0){let r=s.children;for(let a=0,o=r.length;a<o;a++)cc(r[a],e,t,!0)}}var uc=class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,i){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,i)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,i){let r=this.elements;return r[0]=e,r[2]=t,r[1]=n,r[3]=i,this}};function Xc(s,e,t,n){let i=rm(n);switch(t){case Ic:return s*e;case bo:return s*e/i.components*i.byteLength;case To:return s*e/i.components*i.byteLength;case wi:return s*e*2/i.components*i.byteLength;case Ao:return s*e*2/i.components*i.byteLength;case Pc:return s*e*3/i.components*i.byteLength;case yn:return s*e*4/i.components*i.byteLength;case wo:return s*e*4/i.components*i.byteLength;case Zr:case Jr:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case $r:case jr:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case Ro:case Io:return Math.max(s,16)*Math.max(e,8)/4;case Eo:case Co:return Math.max(s,8)*Math.max(e,8)/2;case Po:case Lo:case Do:case Uo:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case No:case Qr:case Fo:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case Oo:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case Bo:return Math.floor((s+4)/5)*Math.floor((e+3)/4)*16;case zo:return Math.floor((s+4)/5)*Math.floor((e+4)/5)*16;case ko:return Math.floor((s+5)/6)*Math.floor((e+4)/5)*16;case Go:return Math.floor((s+5)/6)*Math.floor((e+5)/6)*16;case Ho:return Math.floor((s+7)/8)*Math.floor((e+4)/5)*16;case Vo:return Math.floor((s+7)/8)*Math.floor((e+5)/6)*16;case Wo:return Math.floor((s+7)/8)*Math.floor((e+7)/8)*16;case Xo:return Math.floor((s+9)/10)*Math.floor((e+4)/5)*16;case qo:return Math.floor((s+9)/10)*Math.floor((e+5)/6)*16;case Yo:return Math.floor((s+9)/10)*Math.floor((e+7)/8)*16;case Ko:return Math.floor((s+9)/10)*Math.floor((e+9)/10)*16;case Zo:return Math.floor((s+11)/12)*Math.floor((e+9)/10)*16;case Jo:return Math.floor((s+11)/12)*Math.floor((e+11)/12)*16;case $o:case jo:case Qo:return Math.ceil(s/4)*Math.ceil(e/4)*16;case el:case tl:return Math.ceil(s/4)*Math.ceil(e/4)*8;case ea:case nl:return Math.ceil(s/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function rm(s){switch(s){case rn:case wc:return{byteLength:1,components:1};case Os:case Ec:case Pn:return{byteLength:2,components:1};case Mo:case So:return{byteLength:2,components:4};case In:case vo:case Qt:return{byteLength:4,components:1};case Rc:case Cc:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?De("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function jd(){let s=null,e=!1,t=null,n=null;function i(r,a){n=s.requestAnimationFrame(i),t(r,a)}return{start:function(){e!==!0&&t!==null&&s!==null&&(n=s.requestAnimationFrame(i),e=!0)},stop:function(){s!==null&&s.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){s=r}}}function om(s){let e=new WeakMap;function t(l,c){let u=l.array,h=l.usage,d=u.byteLength,f=s.createBuffer();s.bindBuffer(c,f),s.bufferData(c,u,h),l.onUploadCallback();let g;if(u instanceof Float32Array)g=s.FLOAT;else if(typeof Float16Array<"u"&&u instanceof Float16Array)g=s.HALF_FLOAT;else if(u instanceof Uint16Array)g=s.UNSIGNED_SHORT;else if(u instanceof Int16Array)g=s.SHORT;else if(u instanceof Uint32Array)g=s.UNSIGNED_INT;else if(u instanceof Int32Array)g=s.INT;else if(u instanceof Int8Array)g=s.BYTE;else if(u instanceof Uint8Array)g=s.UNSIGNED_BYTE;else if(u instanceof Uint8ClampedArray)g=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+u);return{buffer:f,type:g,bytesPerElement:u.BYTES_PER_ELEMENT,version:l.version,size:d}}function n(l,c,u){let h=c.array,d=c.updateRanges;if(s.bindBuffer(u,l),d.length===0)s.bufferSubData(u,0,h);else{d.sort(i);let f=0;for(let g=1;g<d.length;g++){let x=d[f],p=d[g];p.start<=x.start+x.count+1?x.count=Math.max(x.count,p.start+p.count-x.start):(++f,d[f]=p)}d.length=f+1;for(let g=0,x=d.length;g<x;g++){let p=d[g];s.bufferSubData(u,p.start*h.BYTES_PER_ELEMENT,h,p.start,p.count)}c.clearUpdateRanges()}c.onUploadCallback()}function i(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),e.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=e.get(l);c&&(s.deleteBuffer(c.buffer),e.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let h=e.get(l);(!h||h.version<l.version)&&e.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let u=e.get(l);if(u===void 0)e.set(l,t(l,c));else if(u.version<l.version){if(u.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(u.buffer,l,c),u.version=l.version}}return{get:r,remove:a,update:o}}var lm=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,cm=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,um=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,hm=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,dm=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,fm=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,pm=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,mm=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,gm=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,_m=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,xm=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,ym=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,vm=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Mm=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Sm=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,bm=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Tm=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Am=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,wm=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Em=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,Rm=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Cm=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Im=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,Pm=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Lm=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,Nm=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Dm=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Um=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Fm=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Om="gl_FragColor = linearToOutputTexel( gl_FragColor );",Bm=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,zm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,km=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Gm=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Hm=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Vm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Wm=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Xm=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,qm=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Ym=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Km=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Zm=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Jm=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,$m=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,jm=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,Qm=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,eg=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,tg=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,ng=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,ig=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,sg=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,rg=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,ag=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,og=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lg=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,cg=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,ug=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,hg=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,dg=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,fg=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,pg=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,mg=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,gg=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,_g=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,xg=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,yg=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,vg=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Mg=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Sg=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,bg=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Tg=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Ag=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,wg=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Eg=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Rg=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Cg=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,Ig=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Pg=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Lg=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Ng=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Dg=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Ug=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Fg=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,Og=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Bg=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,zg=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,kg=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Gg=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Hg=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Vg=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,Wg=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Xg=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,qg=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Yg=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Kg=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Zg=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Jg=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,$g=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,jg=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Qg=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,e0=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,t0=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,n0=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,i0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,s0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,r0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,a0=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,o0=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,l0=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,c0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,u0=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,h0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,d0=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,f0=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,p0=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,m0=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,g0=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,_0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,x0=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,y0=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,v0=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,M0=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,S0=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,b0=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,T0=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,A0=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,w0=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,E0=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,R0=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,C0=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,I0=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,P0=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,L0=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,N0=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,D0=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,U0=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,F0=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,O0=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,B0=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,z0=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,k0=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Qe={alphahash_fragment:lm,alphahash_pars_fragment:cm,alphamap_fragment:um,alphamap_pars_fragment:hm,alphatest_fragment:dm,alphatest_pars_fragment:fm,aomap_fragment:pm,aomap_pars_fragment:mm,batching_pars_vertex:gm,batching_vertex:_m,begin_vertex:xm,beginnormal_vertex:ym,bsdfs:vm,iridescence_fragment:Mm,bumpmap_pars_fragment:Sm,clipping_planes_fragment:bm,clipping_planes_pars_fragment:Tm,clipping_planes_pars_vertex:Am,clipping_planes_vertex:wm,color_fragment:Em,color_pars_fragment:Rm,color_pars_vertex:Cm,color_vertex:Im,common:Pm,defaultnormal_vertex:Lm,displacementmap_pars_vertex:Nm,displacementmap_vertex:Dm,emissivemap_fragment:Um,emissivemap_pars_fragment:Fm,colorspace_fragment:Om,colorspace_pars_fragment:Bm,envmap_fragment:zm,envmap_common_pars_fragment:km,envmap_pars_fragment:Gm,envmap_pars_vertex:Hm,envmap_physical_pars_fragment:Qm,envmap_vertex:Vm,fog_vertex:Wm,fog_pars_vertex:Xm,fog_fragment:qm,fog_pars_fragment:Ym,gradientmap_pars_fragment:Km,lightmap_pars_fragment:Zm,lights_lambert_fragment:Jm,lights_lambert_pars_fragment:$m,lights_pars_begin:jm,lights_toon_fragment:eg,lights_toon_pars_fragment:tg,lights_phong_fragment:ng,lights_phong_pars_fragment:ig,lights_physical_fragment:sg,lights_physical_pars_fragment:rg,lights_fragment_begin:ag,lights_fragment_maps:og,lights_fragment_end:lg,lightprobes_pars_fragment:cg,logdepthbuf_fragment:ug,logdepthbuf_pars_fragment:hg,logdepthbuf_pars_vertex:dg,logdepthbuf_vertex:fg,map_fragment:pg,map_pars_fragment:mg,map_particle_fragment:gg,map_particle_pars_fragment:_g,metalnessmap_fragment:xg,metalnessmap_pars_fragment:yg,morphinstance_vertex:vg,morphcolor_vertex:Mg,morphnormal_vertex:Sg,morphtarget_pars_vertex:bg,morphtarget_vertex:Tg,normal_fragment_begin:Ag,normal_fragment_maps:wg,normal_pars_fragment:Eg,normal_pars_vertex:Rg,normal_vertex:Cg,normalmap_pars_fragment:Ig,clearcoat_normal_fragment_begin:Pg,clearcoat_normal_fragment_maps:Lg,clearcoat_pars_fragment:Ng,iridescence_pars_fragment:Dg,opaque_fragment:Ug,packing:Fg,premultiplied_alpha_fragment:Og,project_vertex:Bg,dithering_fragment:zg,dithering_pars_fragment:kg,roughnessmap_fragment:Gg,roughnessmap_pars_fragment:Hg,shadowmap_pars_fragment:Vg,shadowmap_pars_vertex:Wg,shadowmap_vertex:Xg,shadowmask_pars_fragment:qg,skinbase_vertex:Yg,skinning_pars_vertex:Kg,skinning_vertex:Zg,skinnormal_vertex:Jg,specularmap_fragment:$g,specularmap_pars_fragment:jg,tonemapping_fragment:Qg,tonemapping_pars_fragment:e0,transmission_fragment:t0,transmission_pars_fragment:n0,uv_pars_fragment:i0,uv_pars_vertex:s0,uv_vertex:r0,worldpos_vertex:a0,background_vert:o0,background_frag:l0,backgroundCube_vert:c0,backgroundCube_frag:u0,cube_vert:h0,cube_frag:d0,depth_vert:f0,depth_frag:p0,distance_vert:m0,distance_frag:g0,equirect_vert:_0,equirect_frag:x0,linedashed_vert:y0,linedashed_frag:v0,meshbasic_vert:M0,meshbasic_frag:S0,meshlambert_vert:b0,meshlambert_frag:T0,meshmatcap_vert:A0,meshmatcap_frag:w0,meshnormal_vert:E0,meshnormal_frag:R0,meshphong_vert:C0,meshphong_frag:I0,meshphysical_vert:P0,meshphysical_frag:L0,meshtoon_vert:N0,meshtoon_frag:D0,points_vert:U0,points_frag:F0,shadow_vert:O0,shadow_frag:B0,sprite_vert:z0,sprite_frag:k0},ra=class extends cn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},i=[n,n,n,n,n,n];this.texture=new vr(i),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},i=new Jt(5,5,5),r=new Gn({name:"CubemapFromEquirect",uniforms:Ki(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:jt,blending:Xi});r.uniforms.tEquirect.value=t;let a=new zt(i,r),o=t.minFilter;return t.minFilter===qn&&(t.minFilter=Dt),new Ns(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,i=!0){let r=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,n,i);e.setRenderTarget(r)}},ll=class{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new Ns(1,10,null),this._boxMesh=new zt(new Jt(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let n;return e.mapping===fi||e.mapping===Ai?(this._cubemapMaterial===null&&(this._cubemapMaterial=Ld(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Pd(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=e,this.render(t,0,n),t}render(e,t,n){let i=this._boxMesh,r=this._cubeCamera;i.material=n,r.renderTarget=e,r.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),r.update(this._renderer,i),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Ld(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Pd(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function cl(s,e,t){return new ra(s,{minFilter:qn,generateMipmaps:e,type:Pn,colorSpace:Zt,depthBuffer:t})}function ks(s,e,t){return new Gn({name:s,uniforms:e,vertexShader:Qe.cube_vert,fragmentShader:t,side:jt,blending:Xi,depthTest:!1,depthWrite:!1})}function Pd(s){return ks(s+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Ld(s){return ks(s+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var G0=256,Nd=256,H0=512,Kc=class{constructor(e){this._cubeMapGenerator=new ll(e,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,n=null){let i=t*9-1,r=(i<0?Math.max(i+1,0):Math.pow(2,i))/64,a=Math.min(Math.max(na(6/r),16),G0),o=Math.min(2*a,Nd),l=2/o,c=2/a,u=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==a&&(n.dispose(),n=null),n===null&&(n=cl(a,!1,!1),n.texture.minFilter=Dt);let h=this._getSourceTarget(e);this._blurMaterial===null&&(this._blurMaterial=V0());let d=this._blurMaterial.uniforms;return d.envMap.value=h.texture,d.falloff.value=-.5/(u*u),d.level.value=Math.log2(h.width/o),d.sourceSize.value=o,d.radius.value=a>16?Math.ceil(4*u/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,i=e.mapping===fi||e.mapping===Ai?t[0].width||t[0].image.width:t.width/8,r=Math.min(Math.max(na(i),Nd),H0);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=cl(r,!0,!1)),this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}};function V0(){return ks("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var Me={common:{diffuse:{value:new Ge(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ke},alphaMap:{value:null},alphaMapTransform:{value:new Ke},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ke}},envmap:{envMap:{value:null},envMapRotation:{value:new Ke},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ke}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ke}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ke},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ke},normalScale:{value:new le(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ke},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ke}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ke}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ke}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ge(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Ge(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ke},alphaTest:{value:0},uvTransform:{value:new Ke}},sprite:{diffuse:{value:new Ge(16777215)},opacity:{value:1},center:{value:new le(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ke},alphaMap:{value:null},alphaMapTransform:{value:new Ke},alphaTest:{value:0}}},Zn={basic:{uniforms:qt([Me.common,Me.specularmap,Me.envmap,Me.aomap,Me.lightmap,Me.fog]),vertexShader:Qe.meshbasic_vert,fragmentShader:Qe.meshbasic_frag},lambert:{uniforms:qt([Me.common,Me.specularmap,Me.envmap,Me.aomap,Me.lightmap,Me.emissivemap,Me.bumpmap,Me.normalmap,Me.displacementmap,Me.fog,Me.lights,{emissive:{value:new Ge(0)},envMapIntensity:{value:1}}]),vertexShader:Qe.meshlambert_vert,fragmentShader:Qe.meshlambert_frag},phong:{uniforms:qt([Me.common,Me.specularmap,Me.envmap,Me.aomap,Me.lightmap,Me.emissivemap,Me.bumpmap,Me.normalmap,Me.displacementmap,Me.fog,Me.lights,{emissive:{value:new Ge(0)},specular:{value:new Ge(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Qe.meshphong_vert,fragmentShader:Qe.meshphong_frag},standard:{uniforms:qt([Me.common,Me.envmap,Me.aomap,Me.lightmap,Me.emissivemap,Me.bumpmap,Me.normalmap,Me.displacementmap,Me.roughnessmap,Me.metalnessmap,Me.fog,Me.lights,{emissive:{value:new Ge(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Qe.meshphysical_vert,fragmentShader:Qe.meshphysical_frag},toon:{uniforms:qt([Me.common,Me.aomap,Me.lightmap,Me.emissivemap,Me.bumpmap,Me.normalmap,Me.displacementmap,Me.gradientmap,Me.fog,Me.lights,{emissive:{value:new Ge(0)}}]),vertexShader:Qe.meshtoon_vert,fragmentShader:Qe.meshtoon_frag},matcap:{uniforms:qt([Me.common,Me.bumpmap,Me.normalmap,Me.displacementmap,Me.fog,{matcap:{value:null}}]),vertexShader:Qe.meshmatcap_vert,fragmentShader:Qe.meshmatcap_frag},points:{uniforms:qt([Me.points,Me.fog]),vertexShader:Qe.points_vert,fragmentShader:Qe.points_frag},dashed:{uniforms:qt([Me.common,Me.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Qe.linedashed_vert,fragmentShader:Qe.linedashed_frag},depth:{uniforms:qt([Me.common,Me.displacementmap]),vertexShader:Qe.depth_vert,fragmentShader:Qe.depth_frag},normal:{uniforms:qt([Me.common,Me.bumpmap,Me.normalmap,Me.displacementmap,{opacity:{value:1}}]),vertexShader:Qe.meshnormal_vert,fragmentShader:Qe.meshnormal_frag},sprite:{uniforms:qt([Me.sprite,Me.fog]),vertexShader:Qe.sprite_vert,fragmentShader:Qe.sprite_frag},background:{uniforms:{uvTransform:{value:new Ke},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Qe.background_vert,fragmentShader:Qe.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ke}},vertexShader:Qe.backgroundCube_vert,fragmentShader:Qe.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Qe.cube_vert,fragmentShader:Qe.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Qe.equirect_vert,fragmentShader:Qe.equirect_frag},distance:{uniforms:qt([Me.common,Me.displacementmap,{referencePosition:{value:new N},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Qe.distance_vert,fragmentShader:Qe.distance_frag},shadow:{uniforms:qt([Me.lights,Me.fog,{color:{value:new Ge(0)},opacity:{value:1}}]),vertexShader:Qe.shadow_vert,fragmentShader:Qe.shadow_frag}};Zn.physical={uniforms:qt([Zn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ke},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ke},clearcoatNormalScale:{value:new le(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ke},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ke},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ke},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ke},sheen:{value:0},sheenColor:{value:new Ge(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ke},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ke},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ke},transmissionSamplerSize:{value:new le},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ke},attenuationDistance:{value:0},attenuationColor:{value:new Ge(0)},specularColor:{value:new Ge(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ke},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ke},anisotropyVector:{value:new le},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ke}}]),vertexShader:Qe.meshphysical_vert,fragmentShader:Qe.meshphysical_frag};var al={r:0,b:0,g:0},W0=new Ye,Qd=new Ke;Qd.set(-1,0,0,0,1,0,0,0,1);function X0(s,e,t,n,i,r){let a=new Ge(0),o=i===!0?0:1,l,c,u=null,h=0,d=null,f=new WeakMap,g=null;function x(A){let M=A.isScene===!0?A.background:null;if(M&&M.isTexture){let _=M.mapping;(_===fi||_===Ai||_===qr||_===Yr)&&A.backgroundBlurriness>0&&M.isPMREMTexture===!1?M=p(A):M=e.get(M)}return M}function p(A){let M=A.background,_=f.get(A);_===void 0&&(_={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){_.texture.removeEventListener("dispose",_.onTextureDispose),_.texture=null,_.renderTarget.dispose(),_.renderTarget=null}},f.set(A,_));let T=A.backgroundBlurriness;if(_.texture!==M||_.version!==M.pmremVersion||_.blurriness!==T){let D=M.image;if(!(D&&(M.isCubeTexture===!0?D.length===6&&D.includes(void 0)===!1:D.height>0)))return null;g===null&&(g=new Kc(s)),_.renderTarget=g.fromTexture(M,T,_.renderTarget),_.texture!==M&&(_.texture!==null&&_.texture.removeEventListener("dispose",_.onTextureDispose),M.addEventListener("dispose",_.onTextureDispose),_.texture=M),_.version=M.pmremVersion,_.blurriness=T}return _.renderTarget.texture}function m(A){let M=!1,_=x(A);_===null?E(a,o):_&&_.isColor&&(E(_,1),M=!0);let T=s.xr.getEnvironmentBlendMode();T==="additive"?t.buffers.color.setClear(0,0,0,1,r):T==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(s.autoClear||M)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function b(A,M){let _=x(M);_&&_.isCubeTexture?(c===void 0&&(c=new zt(new Jt(1,1,1),new Gn({name:"BackgroundCubeMaterial",uniforms:Ki(Zn.backgroundCube.uniforms),vertexShader:Zn.backgroundCube.vertexShader,fragmentShader:Zn.backgroundCube.fragmentShader,side:jt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(T,D,C){this.matrixWorld.copyPosition(C.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=_,c.material.uniforms.backgroundBlurriness.value=M.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(W0.makeRotationFromEuler(M.backgroundRotation)).transpose(),_.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Qd),c.material.toneMapped=tt.getTransfer(_.colorSpace)!==dt,(u!==_||h!==_.version||d!==s.toneMapping)&&(c.material.needsUpdate=!0,u=_,h=_.version,d=s.toneMapping),c.layers.enableAll(),A.unshift(c,c.geometry,c.material,0,0,null)):_&&_.isTexture&&(l===void 0&&(l=new zt(new Lr(2,2),new Gn({name:"BackgroundMaterial",uniforms:Ki(Zn.background.uniforms),vertexShader:Zn.background.vertexShader,fragmentShader:Zn.background.fragmentShader,side:Wn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=_,l.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,l.material.toneMapped=tt.getTransfer(_.colorSpace)!==dt,_.matrixAutoUpdate===!0&&_.updateMatrix(),l.material.uniforms.uvTransform.value.copy(_.matrix),(u!==_||h!==_.version||d!==s.toneMapping)&&(l.material.needsUpdate=!0,u=_,h=_.version,d=s.toneMapping),l.layers.enableAll(),A.unshift(l,l.geometry,l.material,0,0,null))}function E(A,M){A.getRGB(al,Hc(s)),t.buffers.color.setClear(al.r,al.g,al.b,M,r)}function S(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),f=new WeakMap,g!==null&&(g.dispose(),g=null)}return{getClearColor:function(){return a},setClearColor:function(A,M=1){a.set(A),o=M,E(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(A){o=A,E(a,o)},render:m,addToRenderList:b,dispose:S}}function q0(s,e){let t=s.getParameter(s.MAX_VERTEX_ATTRIBS),n={},i=d(null),r=i,a=!1;function o(F,k,P,B,W){let Z=!1,G=h(F,B,P,k);r!==G&&(r=G,c(r.object)),Z=f(F,B,P,W),Z&&g(F,B,P,W),W!==null&&e.update(W,s.ELEMENT_ARRAY_BUFFER),(Z||a)&&(a=!1,S(F,k,P,B),W!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,e.get(W).buffer))}function l(){return s.createVertexArray()}function c(F){return s.bindVertexArray(F)}function u(F){return s.deleteVertexArray(F)}function h(F,k,P,B){let W=B.wireframe===!0,Z=n[k.id];Z===void 0&&(Z={},n[k.id]=Z);let G=F.isInstancedMesh===!0?F.id:0,ne=Z[G];ne===void 0&&(ne={},Z[G]=ne);let X=ne[P.id];X===void 0&&(X={},ne[P.id]=X);let ie=X[W];return ie===void 0&&(ie=d(l()),X[W]=ie),ie}function d(F){let k=[],P=[],B=[];for(let W=0;W<t;W++)k[W]=0,P[W]=0,B[W]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:k,enabledAttributes:P,attributeDivisors:B,object:F,attributes:{},index:null}}function f(F,k,P,B){let W=r.attributes,Z=k.attributes,G=0,ne=P.getAttributes();for(let X in ne)if(ne[X].location>=0){let me=W[X],be=Z[X];if(be===void 0&&(X==="instanceMatrix"&&F.instanceMatrix&&(be=F.instanceMatrix),X==="instanceColor"&&F.instanceColor&&(be=F.instanceColor)),me===void 0||me.attribute!==be||be&&me.data!==be.data)return!0;G++}return r.attributesNum!==G||r.index!==B}function g(F,k,P,B){let W={},Z=k.attributes,G=0,ne=P.getAttributes();for(let X in ne)if(ne[X].location>=0){let me=Z[X];me===void 0&&(X==="instanceMatrix"&&F.instanceMatrix&&(me=F.instanceMatrix),X==="instanceColor"&&F.instanceColor&&(me=F.instanceColor));let be={};be.attribute=me,me&&me.data&&(be.data=me.data),W[X]=be,G++}r.attributes=W,r.attributesNum=G,r.index=B}function x(){let F=r.newAttributes;for(let k=0,P=F.length;k<P;k++)F[k]=0}function p(F){m(F,0)}function m(F,k){let P=r.newAttributes,B=r.enabledAttributes,W=r.attributeDivisors;P[F]=1,B[F]===0&&(s.enableVertexAttribArray(F),B[F]=1),W[F]!==k&&(s.vertexAttribDivisor(F,k),W[F]=k)}function b(){let F=r.newAttributes,k=r.enabledAttributes;for(let P=0,B=k.length;P<B;P++)k[P]!==F[P]&&(s.disableVertexAttribArray(P),k[P]=0)}function E(F,k,P,B,W,Z,G){G===!0?s.vertexAttribIPointer(F,k,P,W,Z):s.vertexAttribPointer(F,k,P,B,W,Z)}function S(F,k,P,B){x();let W=B.attributes,Z=P.getAttributes(),G=k.defaultAttributeValues;for(let ne in Z){let X=Z[ne];if(X.location>=0){let ie=W[ne];if(ie===void 0&&(ne==="instanceMatrix"&&F.instanceMatrix&&(ie=F.instanceMatrix),ne==="instanceColor"&&F.instanceColor&&(ie=F.instanceColor)),ie!==void 0){let me=ie.normalized,be=ie.itemSize,Xe=e.get(ie);if(Xe===void 0)continue;let K=Xe.buffer,ve=Xe.type,Ee=Xe.bytesPerElement,Ue=ve===s.INT||ve===s.UNSIGNED_INT||ie.gpuType===vo;if(ie.isInterleavedBufferAttribute){let de=ie.data,Le=de.isInterleavedBuffer===!0?de.stride:de.itemSize,pt=ie.offset;if(de.isInstancedInterleavedBuffer||de.isInstancedBufferAttribute){for(let Oe=0;Oe<X.locationSize;Oe++)m(X.location+Oe,de.meshPerAttribute);F.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=de.meshPerAttribute*de.count)}else for(let Oe=0;Oe<X.locationSize;Oe++)p(X.location+Oe);s.bindBuffer(s.ARRAY_BUFFER,K);for(let Oe=0;Oe<X.locationSize;Oe++)E(X.location+Oe,be/X.locationSize,ve,me,Le*Ee,(pt+be/X.locationSize*Oe)*Ee,Ue)}else{if(ie.isInstancedBufferAttribute){for(let de=0;de<X.locationSize;de++)m(X.location+de,ie.meshPerAttribute);F.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=ie.meshPerAttribute*ie.count)}else for(let de=0;de<X.locationSize;de++)p(X.location+de);s.bindBuffer(s.ARRAY_BUFFER,K);for(let de=0;de<X.locationSize;de++)E(X.location+de,be/X.locationSize,ve,me,be*Ee,be/X.locationSize*de*Ee,Ue)}}else if(G!==void 0){let me=G[ne];if(me!==void 0)switch(me.length){case 2:s.vertexAttrib2fv(X.location,me);break;case 3:s.vertexAttrib3fv(X.location,me);break;case 4:s.vertexAttrib4fv(X.location,me);break;default:s.vertexAttrib1fv(X.location,me)}}}}b()}function A(){D();for(let F in n){let k=n[F];for(let P in k){let B=k[P];for(let W in B){let Z=B[W];for(let G in Z)u(Z[G].object),delete Z[G];delete B[W]}}delete n[F]}}function M(F){if(n[F.id]===void 0)return;let k=n[F.id];for(let P in k){let B=k[P];for(let W in B){let Z=B[W];for(let G in Z)u(Z[G].object),delete Z[G];delete B[W]}}delete n[F.id]}function _(F){for(let k in n){let P=n[k];for(let B in P){let W=P[B];if(W[F.id]===void 0)continue;let Z=W[F.id];for(let G in Z)u(Z[G].object),delete Z[G];delete W[F.id]}}}function T(F){for(let k in n){let P=n[k],B=F.isInstancedMesh===!0?F.id:0,W=P[B];if(W!==void 0){for(let Z in W){let G=W[Z];for(let ne in G)u(G[ne].object),delete G[ne];delete W[Z]}delete P[B],Object.keys(P).length===0&&delete n[k]}}}function D(){C(),a=!0,r!==i&&(r=i,c(r.object))}function C(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:o,reset:D,resetDefaultState:C,dispose:A,releaseStatesOfGeometry:M,releaseStatesOfObject:T,releaseStatesOfProgram:_,initAttributes:x,enableAttribute:p,disableUnusedAttributes:b}}function Y0(s,e,t){let n;function i(l){n=l}function r(l,c){s.drawArrays(n,l,c),t.update(c,n,1)}function a(l,c,u){u!==0&&(s.drawArraysInstanced(n,l,c,u),t.update(c,n,u))}function o(l,c,u){if(u===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,u);let d=0;for(let f=0;f<u;f++)d+=c[f];t.update(d,n,1)}this.setMode=i,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function K0(s,e,t,n){let i;function r(){if(i!==void 0)return i;if(e.has("EXT_texture_filter_anisotropic")===!0){let _=e.get("EXT_texture_filter_anisotropic");i=s.getParameter(_.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function a(_){return!(_!==yn&&n.convert(_)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(_){let T=_===Pn&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(_!==rn&&_!==Qt&&!T&&n.convert(_)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE))}function l(_){if(_==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";_="mediump"}return _==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",u=l(c);u!==c&&(De("WebGLRenderer:",c,"not supported, using",u,"instead."),c=u);let h=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.logarithmicDepthBuffer===!0&&h===!1;t.reversedDepthBuffer===!0&&h===!1&&De("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&h===!0&&De("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),g=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=s.getParameter(s.MAX_TEXTURE_SIZE),p=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),m=s.getParameter(s.MAX_VERTEX_ATTRIBS),b=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),E=s.getParameter(s.MAX_VARYING_VECTORS),S=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),A=s.getParameter(s.MAX_SAMPLES),M=s.getParameter(s.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:h,maxTextures:f,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:p,maxAttributes:m,maxVertexUniforms:b,maxVaryings:E,maxFragmentUniforms:S,maxSamples:A,samples:M}}function Z0(s){let e=this,t=null,n=0,i=!1,r=!1,a=new En,o=new Ke,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(h,d){let f=h.length!==0||d||n!==0||i;return i=d,n=h.length,f},this.beginShadows=function(){r=!0,u(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(h,d){t=u(h,d,0)},this.setState=function(h,d,f){let g=h.clippingPlanes,x=h.clipIntersection,p=h.clipShadows,m=s.get(h);if(!i||g===null||g.length===0||r&&!p)r?u(null):c();else{let b=r?0:n,E=b*4,S=m.clippingState||null;l.value=S,S=u(g,d,E,f);for(let A=0;A!==E;++A)S[A]=t[A];m.clippingState=S,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=b}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function u(h,d,f,g){let x=h!==null?h.length:0,p=null;if(x!==0){if(p=l.value,g!==!0||p===null){let m=f+x*4,b=d.matrixWorldInverse;o.getNormalMatrix(b),(p===null||p.length<m)&&(p=new Float32Array(m));for(let E=0,S=f;E!==x;++E,S+=4)a.copy(h[E]).applyMatrix4(b,o),a.normal.toArray(p,S),p[S+3]=a.constant}l.value=p,l.needsUpdate=!0}return e.numPlanes=x,e.numIntersection=0,p}}var Dd=256,J0=3,$0=20,ef=256,tf=16,j0=3,Q0=new N,e_=new Ge,ul=class s{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new ll(e,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,i=100,r={}){let{size:a=256,position:o=Q0}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),u=this._getSourceTarget(!0);t>0&&(u.texture.mipmapsAutoUpdate=!1);let h=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,g=l.autoClearStencil,x=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(e.background=l.getClearColor(e_));let p=new Ns(n,i,u);return p.position.copy(o),p.update(l,e),l.autoClear=h,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=g,e.background=x,t>0&&(u.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(Dd,na(e))}_fromTexture(e,t){e.mapping===fi||e.mapping===Ai?this._setSize(e.image.length===0?Dd:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=cl(e,!1,!1),n=Math.log2(e)-J0;for(let i=0;i<=n;i++)t.texture.mipmaps.push({width:e>>i,height:e>>i});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=cl(t,!0,e)),this._sourceTarget}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=t_(),this._integrationMaterial=n_());let t=this._cubeSize,n=e.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/tf);for(let a=0;a<=n;a++){let o=s.lodToRoughness(a,n);if(a>n-j0)r.roughness.value=o,this._cubeMapGenerator.render(e,a,this._integrationMaterial);else{let l=o>0?Math.log2(t)+.5*Math.log2(6/(ef*Math.pow(o,4)))+.5:0;i.roughness.value=o,i.lodBias.value=l,this._cubeMapGenerator.render(e,a,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=i_());let n=this._blurMaterial,i=n.uniforms,r=this._sourceTarget;i.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,i.envMap.value=r.texture,this._cubeMapGenerator.render(e,0,n),i.envMap.value=e.texture,this._cubeMapGenerator.render(r,0,n)}};function t_(){return ks("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${ef}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function n_(){return ks("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:tf}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function i_(){return ks("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${$0}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function s_(s){let e=new WeakMap,t=new WeakMap,n=null;function i(d,f=!1){return d==null?null:f?a(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===qr||f===Yr)if(e.has(d)){let g=e.get(d).texture;return o(g,d.mapping)}else{let g=d.image;if(g&&g.height>0){let x=new ra(g.height);return x.fromEquirectangularTexture(s,d),e.set(d,x),d.addEventListener("dispose",c),o(x.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let f=d.mapping,g=f===qr||f===Yr,x=f===fi||f===Ai;if(g||x){let p=t.get(d),m=p!==void 0?p.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==m)return n===null&&(n=new ul(s)),p=g?n.fromEquirectangular(d,p):n.fromCubemap(d,p),p.texture.pmremVersion=d.pmremVersion,t.set(d,p),p.texture;if(p!==void 0)return p.texture;{let b=d.image;return g&&b&&b.height>0||x&&b&&l(b)?(n===null&&(n=new ul(s)),p=g?n.fromEquirectangular(d):n.fromCubemap(d),p.texture.pmremVersion=d.pmremVersion,t.set(d,p),d.addEventListener("dispose",u),p.texture):null}}}return d}function o(d,f){return f===qr?d.mapping=fi:f===Yr&&(d.mapping=Ai),d}function l(d){let f=0,g=6;for(let x=0;x<g;x++)d[x]!==void 0&&f++;return f===g}function c(d){let f=d.target;f.removeEventListener("dispose",c);let g=e.get(f);g!==void 0&&(e.delete(f),g.dispose())}function u(d){let f=d.target;f.removeEventListener("dispose",u);let g=t.get(f);g!==void 0&&(t.delete(f),g.dispose())}function h(){e=new WeakMap,t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:i,dispose:h}}function r_(s){let e={};function t(n){if(e[n]!==void 0)return e[n];let i=s.getExtension(n);return e[n]=i,i}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let i=t(n);return i===null&&mn("WebGLRenderer: "+n+" extension not supported."),i}}}function a_(s,e,t,n){let i={},r=new WeakMap,a=new FinalizationRegistry(g=>delete i[g]);function o(g){l(g.target)}function l(g){g.index!==null&&e.remove(g.index);for(let p in g.attributes)e.remove(g.attributes[p]);g.removeEventListener("dispose",o),delete i[g.id],a.unregister(g);let x=r.get(g);x&&(e.remove(x),r.delete(g)),n.releaseStatesOfGeometry(g),g.isInstancedBufferGeometry===!0&&delete g._maxInstanceCount,t.memory.geometries--}function c(g,x){return i[x.id]!==void 0||(x.addEventListener("dispose",o),i[x.id]=new WeakRef(x),a.register(x,x.id,x),t.memory.geometries++),x}function u(g){let x=g.attributes;for(let p in x)e.update(x[p],s.ARRAY_BUFFER)}function h(g){let x=g.index,p=g.attributes.position,m=0;if(p===void 0)return;let b=x!==null?x.count:p.count-1,E=p.count>=65535?vs:ys,S=new E(Math.ceil(b/3)*6,1),A=S.array;if(x!==null){let _=x.array;m=x.version;for(let T=0,D=0;T<b;T+=3){let C=_[T+0],F=_[T+1],k=_[T+2];A[D++]=C,A[D++]=F,A[D++]=F,A[D++]=k,A[D++]=k,A[D++]=C}}else{m=p.version;for(let _=0,T=0;_<b;_+=3){let D=_+0,C=_+1,F=_+2;A[T++]=D,A[T++]=C,A[T++]=C,A[T++]=F,A[T++]=F,A[T++]=D}}S.version=m;let M=r.get(g);M&&e.remove(M),r.set(g,S)}function d(g){let x=r.get(g);if(x){let p=g.index;p!==null&&x.version<p.version&&h(g)}else h(g);return r.get(g)}function f(){for(let g in i){let x=i[g].deref();x!==void 0&&l(x)}}return{get:c,update:u,getWireframeAttribute:d,dispose:f}}function o_(s,e,t){let n;function i(h){n=h}let r,a;function o(h){r=h.type,a=h.bytesPerElement}function l(h,d){s.drawElements(n,d,r,h*a),t.update(d,n,1)}function c(h,d,f){f!==0&&(s.drawElementsInstanced(n,d,r,h*a,f),t.update(d,n,f))}function u(h,d,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,h,0,f);let x=0;for(let p=0;p<f;p++)x+=d[p];t.update(x,n,1)}this.setMode=i,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=u}function l_(s){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(t.calls++,a){case s.TRIANGLES:t.triangles+=o*(r/3);break;case s.LINES:t.lines+=o*(r/2);break;case s.LINE_STRIP:t.lines+=o*(r-1);break;case s.LINE_LOOP:t.lines+=o*r;break;case s.POINTS:t.points+=o*r;break;default:He("WebGLInfo: Unknown draw mode:",a);break}}function i(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:i,update:n}}function c_(s,e,t){let n=new WeakMap,i=new lt;function r(a,o,l){let c=a.morphTargetInfluences,u=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,h=u!==void 0?u.length:0,d=n.get(o);if(d===void 0||d.count!==h){let D=function(){_.dispose(),n.delete(o),o.removeEventListener("dispose",D)};d!==void 0&&d.texture.dispose();let f=o.morphAttributes.position!==void 0,g=o.morphAttributes.normal!==void 0,x=o.morphAttributes.color!==void 0,p=o.morphAttributes.position||[],m=o.morphAttributes.normal||[],b=o.morphAttributes.color||[],E=0;f===!0&&(E=1),g===!0&&(E=2),x===!0&&(E=3);let S=o.attributes.position.count*E,A=1;S>e.maxTextureSize&&(A=Math.ceil(S/e.maxTextureSize),S=e.maxTextureSize);let M=new Float32Array(S*A*4*h),_=new hr(M,S,A,h);_.type=Qt,_.needsUpdate=!0;let T=E*4;for(let C=0;C<h;C++){let F=p[C],k=m[C],P=b[C],B=S*A*4*C;for(let W=0;W<F.count;W++){let Z=W*T;f===!0&&(i.fromBufferAttribute(F,W),M[B+Z+0]=i.x,M[B+Z+1]=i.y,M[B+Z+2]=i.z,M[B+Z+3]=0),g===!0&&(i.fromBufferAttribute(k,W),M[B+Z+4]=i.x,M[B+Z+5]=i.y,M[B+Z+6]=i.z,M[B+Z+7]=0),x===!0&&(i.fromBufferAttribute(P,W),M[B+Z+8]=i.x,M[B+Z+9]=i.y,M[B+Z+10]=i.z,M[B+Z+11]=P.itemSize===4?i.w:1)}}d={count:h,texture:_,size:new le(S,A)},n.set(o,d),o.addEventListener("dispose",D)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(s,"morphTexture",a.morphTexture,t);else{let f=0;for(let x=0;x<c.length;x++)f+=c[x];let g=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(s,"morphTargetBaseInfluence",g),l.getUniforms().setValue(s,"morphTargetInfluences",c)}l.getUniforms().setValue(s,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(s,"morphTargetsTextureSize",d.size)}return{update:r}}function u_(s,e,t,n,i){let r=new WeakMap;function a(c){let u=i.render.frame,h=c.geometry,d=e.get(c,h);if(r.get(d)!==u&&(e.update(d),r.set(d,u)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==u&&(t.update(c.instanceMatrix,s.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,s.ARRAY_BUFFER),r.set(c,u))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==u&&(f.update(),r.set(f,u))}return d}function o(){r=new WeakMap}function l(c){let u=c.target;u.removeEventListener("dispose",l),n.releaseStatesOfObject(u),t.remove(u.instanceMatrix),u.instanceColor!==null&&t.remove(u.instanceColor)}return{update:a,dispose:o}}var h_={[xc]:"LINEAR_TONE_MAPPING",[yc]:"REINHARD_TONE_MAPPING",[vc]:"CINEON_TONE_MAPPING",[Mc]:"ACES_FILMIC_TONE_MAPPING",[bc]:"AGX_TONE_MAPPING",[Tc]:"NEUTRAL_TONE_MAPPING",[Sc]:"CUSTOM_TONE_MAPPING"};function d_(s,e,t,n,i,r){let a=new cn(e,t,{type:s,depthBuffer:i,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,u=new Ct;u.setAttribute("position",new at([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute("uv",new at([0,2,0,0,2,0],2));let h=new oo({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new zt(u,h),f=new Hi(-1,1,1,-1,0,1),g=null,x=null,p=!1,m,b=null,E=[],S=!1,A=performance.now();this.setSize=function(M,_){a.setSize(M,_),o!==null&&o.setSize(M,_),l!==null&&l.setSize(M,_);for(let T=0;T<E.length;T++){let D=E[T];D.setSize&&D.setSize(M,_)}},this.setEffects=function(M){E=M,S=E.length>0&&E[0].isRenderPass===!0;let _=a.width,T=a.height;E.length>0&&o===null&&(o=new cn(_,T,{type:Pn,depthBuffer:!1,stencilBuffer:!1}),l=new cn(_,T,{type:Pn,depthBuffer:!1,stencilBuffer:!1}));let D=i===!0&&E.some(C=>C.needsDepthTexture===!0);D!==(a.depthTexture!==null)&&(D===!0&&c===null&&(c=new oi(_,T),r===!0&&(c.format=Yn,c.type=Yi)),a.dispose(),a.depthTexture=D?c:null,a.resolveDepthBuffer=D,a.storeMultisampledDepthBuffer=D);for(let C=0;C<E.length;C++){let F=E[C];F.setSize&&F.setSize(_,T),D&&F.needsDepthTexture===!0&&F.setDepthTexture&&F.setDepthTexture(c)}},this.begin=function(M,_){if(p||M.toneMapping===Xn&&E.length===0)return!1;if(b=_,_!==null){let T=_.width,D=_.height;(a.width!==T||a.height!==D)&&this.setSize(T,D)}return S===!1&&M.setRenderTarget(a),m=M.toneMapping,M.toneMapping=Xn,!0},this.hasRenderPass=function(){return S},this.end=function(M){M.toneMapping=m,p=!0;let _=performance.now(),T=(_-A)/1e3;A=_;let D=a,C=o;for(let F=0;F<E.length;F++){let k=E[F];k.enabled!==!1&&(k.render(M,C,D,T),k.needsSwap!==!1&&(D=C,C=C===o?l:o))}if(g!==M.outputColorSpace||x!==M.toneMapping){g=M.outputColorSpace,x=M.toneMapping,h.defines={},tt.getTransfer(g)===dt&&(h.defines.SRGB_TRANSFER="");let F=h_[x];F&&(h.defines[F]=""),h.needsUpdate=!0}h.uniforms.tDiffuse.value=D.texture,M.setRenderTarget(b),M.render(d,f),b=null,p=!1},this.isCompositing=function(){return p},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),u.dispose(),h.dispose()}}var nf=new Ut,sf=new oi(1,1),rf=new Sr(1),af=new hr,of=new ja,lf=new vr,Ud=[],Fd=[],Od=new Float32Array(16),Bd=new Float32Array(9),zd=new Float32Array(4);function Gs(s,e,t){let n=s[0];if(n<=0||n>0)return s;let i=e*t,r=Ud[i];if(r===void 0&&(r=new Float32Array(i),Ud[i]=r),e!==0){n.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=t,s[a].toArray(r,o)}return r}function Ft(s,e){if(s.length!==e.length)return!1;for(let t=0,n=s.length;t<n;t++)if(s[t]!==e[t])return!1;return!0}function Ot(s,e){for(let t=0,n=e.length;t<n;t++)s[t]=e[t]}function dl(s,e){let t=Fd[e];t===void 0&&(t=new Int32Array(e),Fd[e]=t);for(let n=0;n!==e;++n)t[n]=s.allocateTextureUnit();return t}function f_(s,e){let t=this.cache;t[0]!==e&&(s.uniform1f(this.addr,e),t[0]=e)}function p_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ft(t,e))return;s.uniform2fv(this.addr,e),Ot(t,e)}}function m_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(s.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Ft(t,e))return;s.uniform3fv(this.addr,e),Ot(t,e)}}function g_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ft(t,e))return;s.uniform4fv(this.addr,e),Ot(t,e)}}function __(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ft(t,e))return;s.uniformMatrix2fv(this.addr,!1,e),Ot(t,e)}else{if(Ft(t,n))return;zd.set(n),s.uniformMatrix2fv(this.addr,!1,zd),Ot(t,n)}}function x_(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ft(t,e))return;s.uniformMatrix3fv(this.addr,!1,e),Ot(t,e)}else{if(Ft(t,n))return;Bd.set(n),s.uniformMatrix3fv(this.addr,!1,Bd),Ot(t,n)}}function y_(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ft(t,e))return;s.uniformMatrix4fv(this.addr,!1,e),Ot(t,e)}else{if(Ft(t,n))return;Od.set(n),s.uniformMatrix4fv(this.addr,!1,Od),Ot(t,n)}}function v_(s,e){let t=this.cache;e=Number(e),t[0]!==e&&(s.uniform1i(this.addr,e),t[0]=e)}function M_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ft(t,e))return;s.uniform2iv(this.addr,e),Ot(t,e)}}function S_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ft(t,e))return;s.uniform3iv(this.addr,e),Ot(t,e)}}function b_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ft(t,e))return;s.uniform4iv(this.addr,e),Ot(t,e)}}function T_(s,e){let t=this.cache;t[0]!==e&&(s.uniform1ui(this.addr,e),t[0]=e)}function A_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ft(t,e))return;s.uniform2uiv(this.addr,e),Ot(t,e)}}function w_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ft(t,e))return;s.uniform3uiv(this.addr,e),Ot(t,e)}}function E_(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ft(t,e))return;s.uniform4uiv(this.addr,e),Ot(t,e)}}function fl(s){return s.version===0&&(s.compareFunction=Uc,s.needsUpdate=!0),s}function R_(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i);let r;this.type===s.SAMPLER_2D_SHADOW?r=fl(sf):r=nf,t.setTexture2D(e||r,i)}function C_(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture3D(e||of,i)}function I_(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i);let r;this.type===s.SAMPLER_CUBE_SHADOW?r=fl(rf):r=lf,t.setTextureCube(e||r,i)}function P_(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture2DArray(e||af,i)}function L_(s){switch(s){case 5126:return f_;case 35664:return p_;case 35665:return m_;case 35666:return g_;case 35674:return __;case 35675:return x_;case 35676:return y_;case 5124:case 35670:return v_;case 35667:case 35671:return M_;case 35668:case 35672:return S_;case 35669:case 35673:return b_;case 5125:return T_;case 36294:return A_;case 36295:return w_;case 36296:return E_;case 35678:case 36198:case 36298:case 36306:case 35682:return R_;case 35679:case 36299:case 36307:return C_;case 35680:case 36300:case 36308:case 36293:return I_;case 36289:case 36303:case 36311:case 36292:return P_}}function N_(s,e){s.uniform1fv(this.addr,e)}function D_(s,e){let t=Gs(e,this.size,2);s.uniform2fv(this.addr,t)}function U_(s,e){let t=Gs(e,this.size,3);s.uniform3fv(this.addr,t)}function F_(s,e){let t=Gs(e,this.size,4);s.uniform4fv(this.addr,t)}function O_(s,e){let t=Gs(e,this.size,4);s.uniformMatrix2fv(this.addr,!1,t)}function B_(s,e){let t=Gs(e,this.size,9);s.uniformMatrix3fv(this.addr,!1,t)}function z_(s,e){let t=Gs(e,this.size,16);s.uniformMatrix4fv(this.addr,!1,t)}function k_(s,e){s.uniform1iv(this.addr,e)}function G_(s,e){s.uniform2iv(this.addr,e)}function H_(s,e){s.uniform3iv(this.addr,e)}function V_(s,e){s.uniform4iv(this.addr,e)}function W_(s,e){s.uniform1uiv(this.addr,e)}function X_(s,e){s.uniform2uiv(this.addr,e)}function q_(s,e){s.uniform3uiv(this.addr,e)}function Y_(s,e){s.uniform4uiv(this.addr,e)}function K_(s,e,t){let n=this.cache,i=e.length,r=dl(t,i);Ft(n,r)||(s.uniform1iv(this.addr,r),Ot(n,r));let a;this.type===s.SAMPLER_2D_SHADOW?a=fl(sf):a=nf;for(let o=0;o!==i;++o)t.setTexture2D(e[o]||a,r[o])}function Z_(s,e,t){let n=this.cache,i=e.length,r=dl(t,i);Ft(n,r)||(s.uniform1iv(this.addr,r),Ot(n,r));for(let a=0;a!==i;++a)t.setTexture3D(e[a]||of,r[a])}function J_(s,e,t){let n=this.cache,i=e.length,r=dl(t,i);Ft(n,r)||(s.uniform1iv(this.addr,r),Ot(n,r));let a;this.type===s.SAMPLER_CUBE_SHADOW?a=fl(rf):a=lf;for(let o=0;o!==i;++o)t.setTextureCube(e[o]||a,r[o])}function $_(s,e,t){let n=this.cache,i=e.length,r=dl(t,i);Ft(n,r)||(s.uniform1iv(this.addr,r),Ot(n,r));for(let a=0;a!==i;++a)t.setTexture2DArray(e[a]||af,r[a])}function j_(s){switch(s){case 5126:return N_;case 35664:return D_;case 35665:return U_;case 35666:return F_;case 35674:return O_;case 35675:return B_;case 35676:return z_;case 5124:case 35670:return k_;case 35667:case 35671:return G_;case 35668:case 35672:return H_;case 35669:case 35673:return V_;case 5125:return W_;case 36294:return X_;case 36295:return q_;case 36296:return Y_;case 35678:case 36198:case 36298:case 36306:case 35682:return K_;case 35679:case 36299:case 36307:return Z_;case 35680:case 36300:case 36308:case 36293:return J_;case 36289:case 36303:case 36311:case 36292:return $_}}var Zc=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=L_(t.type)}},Jc=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=j_(t.type)}},$c=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let i=this.seq;for(let r=0,a=i.length;r!==a;++r){let o=i[r];o.setValue(e,t[o.id],n)}}},qc=/(\w+)(\])?(\[|\.)?/g;function kd(s,e){s.seq.push(e),s.map[e.id]=e}function Q_(s,e,t){let n=s.name,i=n.length;for(qc.lastIndex=0;;){let r=qc.exec(n),a=qc.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===i){kd(t,c===void 0?new Zc(o,s,e):new Jc(o,s,e));break}else{let h=t.map[o];h===void 0&&(h=new $c(o),kd(t,h)),t=h}}}var zs=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=e.getActiveUniform(t,a),l=e.getUniformLocation(t,o.name);Q_(o,l,this)}let i=[],r=[];for(let a of this.seq)a.type===e.SAMPLER_2D_SHADOW||a.type===e.SAMPLER_CUBE_SHADOW||a.type===e.SAMPLER_2D_ARRAY_SHADOW?i.push(a):r.push(a);i.length>0&&(this.seq=i.concat(r))}setValue(e,t,n,i){let r=this.map[t];r!==void 0&&r.setValue(e,n,i)}setOptional(e,t,n){let i=t[n];i!==void 0&&this.setValue(e,n,i)}static upload(e,t,n,i){for(let r=0,a=t.length;r!==a;++r){let o=t[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,i)}}static seqWithValue(e,t){let n=[];for(let i=0,r=e.length;i!==r;++i){let a=e[i];a.id in t&&n.push(a)}return n}};function Gd(s,e,t){let n=s.createShader(e);return s.shaderSource(n,t),s.compileShader(n),n}var ex=37297,tx=0;function nx(s,e){let t=s.split(`
`),n=[],i=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let a=i;a<r;a++){let o=a+1;n.push(`${o===e?">":" "} ${o}: ${t[a]}`)}return n.join(`
`)}var Hd=new Ke;function ix(s){tt._getMatrix(Hd,tt.workingColorSpace,s);let e=`mat3( ${Hd.elements.map(t=>t.toFixed(4))} )`;switch(tt.getTransfer(s)){case cr:return[e,"LinearTransferOETF"];case dt:return[e,"sRGBTransferOETF"];default:return De("WebGLProgram: Unsupported color space: ",s),[e,"LinearTransferOETF"]}}function Vd(s,e,t){let n=s.getShaderParameter(e,s.COMPILE_STATUS),r=(s.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return t.toUpperCase()+`

`+r+`

`+nx(s.getShaderSource(e),o)}else return r}function sx(s,e){let t=ix(e);return[`vec4 ${s}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var rx={[xc]:"Linear",[yc]:"Reinhard",[vc]:"Cineon",[Mc]:"ACESFilmic",[bc]:"AgX",[Tc]:"Neutral",[Sc]:"Custom"};function ax(s,e){let t=rx[e];return t===void 0?(De("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+s+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+s+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var ol=new N;function ox(){tt.getLuminanceCoefficients(ol);let s=ol.x.toFixed(4),e=ol.y.toFixed(4),t=ol.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function lx(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(sa).join(`
`)}function cx(s){let e=[];for(let t in s){let n=s[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function ux(s,e){let t={},n=s.getProgramParameter(e,s.ACTIVE_ATTRIBUTES);for(let i=0;i<n;i++){let r=s.getActiveAttrib(e,i),a=r.name,o=1;r.type===s.FLOAT_MAT2&&(o=2),r.type===s.FLOAT_MAT3&&(o=3),r.type===s.FLOAT_MAT4&&(o=4),t[a]={type:r.type,location:s.getAttribLocation(e,a),locationSize:o}}return t}function sa(s){return s!==""}function Wd(s,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return s.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function Xd(s,e){return s.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var hx=/^[ \t]*#include +<([\w\d./]+)>/gm;function jc(s){return s.replace(hx,dx)}function dx(s,e){let t=Qe[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return jc(t)}var fx=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function qd(s){return s.replace(fx,px)}function px(s,e,t,n){let i="";for(let r=parseInt(e);r<parseInt(t);r++)i+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return i}function Yd(s){let e=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?e+=`
#define HIGH_PRECISION`:s.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var mx={[Wi]:"SHADOWMAP_TYPE_PCF",[Ds]:"SHADOWMAP_TYPE_VSM"};function gx(s){return mx[s.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var _x={[Ai]:"ENVMAP_MODE_REFRACTION"};function xx(s){return s.envMap===!1?"ENVMAP_MODE_REFLECTION":_x[s.envMapMode]||"ENVMAP_MODE_REFLECTION"}var yx={[_c]:"ENVMAP_BLENDING_MULTIPLY",[od]:"ENVMAP_BLENDING_MIX",[ld]:"ENVMAP_BLENDING_ADD"};function vx(s){return s.envMap===!1?"ENVMAP_BLENDING_NONE":yx[s.combine]||"ENVMAP_BLENDING_NONE"}function Mx(s,e,t,n){let i=s.getContext(),r=t.defines,a=t.vertexShader,o=t.fragmentShader,l=gx(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",u=xx(t),h=vx(t),d=lx(t),f=cx(r),g=i.createProgram(),x,p,m=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(x=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(sa).join(`
`),x.length>0&&(x+=`
`),p=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(sa).join(`
`),p.length>0&&(p+=`
`)):(x=[Yd(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+u:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(sa).join(`
`),p=[Yd(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+u:"",t.envMap?"#define "+h:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Xn?"#define TONE_MAPPING":"",t.toneMapping!==Xn?Qe.tonemapping_pars_fragment:"",t.toneMapping!==Xn?ax("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Qe.colorspace_pars_fragment,sx("linearToOutputTexel",t.outputColorSpace),ox(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(sa).join(`
`)),a=jc(a),a=Wd(a,t),a=Xd(a,t),o=jc(o),o=Wd(o,t),o=Xd(o,t),a=qd(a),o=qd(o),t.isRawShaderMaterial!==!0&&(m=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,p=["#define varying in",t.glslVersion===Oc?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Oc?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let b=m+x+a,E=m+p+o,S=Gd(i,i.VERTEX_SHADER,b),A=Gd(i,i.FRAGMENT_SHADER,E);i.attachShader(g,S),i.attachShader(g,A),t.index0AttributeName!==void 0?i.bindAttribLocation(g,0,t.index0AttributeName):t.hasPositionAttribute===!0&&i.bindAttribLocation(g,0,"position"),i.linkProgram(g);function M(C){if(s.debug.checkShaderErrors){let F=i.getProgramInfoLog(g)||"",k=i.getShaderInfoLog(S)||"",P=i.getShaderInfoLog(A)||"",B=F.trim(),W=k.trim(),Z=P.trim(),G=!0,ne=!0;if(i.getProgramParameter(g,i.LINK_STATUS)===!1)if(G=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(i,g,S,A);else{let X=Vd(i,S,"vertex"),ie=Vd(i,A,"fragment");He("WebGLProgram: Shader Error "+i.getError()+" - VALIDATE_STATUS "+i.getProgramParameter(g,i.VALIDATE_STATUS)+`

Material Name: `+C.name+`
Material Type: `+C.type+`

Program Info Log: `+B+`
`+X+`
`+ie)}else B!==""?De("WebGLProgram: Program Info Log:",B):(W===""||Z==="")&&(ne=!1);ne&&(C.diagnostics={runnable:G,programLog:B,vertexShader:{log:W,prefix:x},fragmentShader:{log:Z,prefix:p}})}i.deleteShader(S),i.deleteShader(A),_=new zs(i,g),T=ux(i,g)}let _;this.getUniforms=function(){return _===void 0&&M(this),_};let T;this.getAttributes=function(){return T===void 0&&M(this),T};let D=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return D===!1&&(D=i.getProgramParameter(g,ex)),D},this.destroy=function(){n.releaseStatesOfProgram(this),i.deleteProgram(g),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=tx++,this.cacheKey=e,this.usedTimes=1,this.program=g,this.vertexShader=S,this.fragmentShader=A,this}var Sx=0,Qc=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let i=this._getShaderCacheForMaterial(e);return i.has(t)===!1&&(i.add(t),t.usedTimes++),i.has(n)===!1&&(i.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new eu(e),t.set(e,n)),n}},eu=class{constructor(e){this.id=Sx++,this.code=e,this.usedTimes=0}};function bx(s){return s===wi||s===Qr||s===ea}function Tx(s,e,t,n,i,r){let a=new _s,o=new Qc,l=new Set,c=[],u=new Map,h=n.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(_){return l.add(_),_===0?"uv":`uv${_}`}function g(_,T,D,C,F,k){let P=C.fog,B=F.geometry,W=_.isMeshStandardMaterial||_.isMeshLambertMaterial||_.isMeshPhongMaterial?C.environment:null,Z=_.isMeshStandardMaterial||_.isMeshLambertMaterial&&!_.envMap||_.isMeshPhongMaterial&&!_.envMap,G=e.get(_.envMap||W,Z),ne=d[_.type],X=n.precision;_.precision!==null&&(X=n.getMaxPrecision(_.precision),X!==_.precision&&De("WebGLProgram.getParameters:",_.precision,"not supported, using",X,"instead."));let ie=B.morphAttributes.position||B.morphAttributes.normal||B.morphAttributes.color,me=ie!==void 0?ie.length:0,be=0;B.morphAttributes.position!==void 0&&(be=1),B.morphAttributes.normal!==void 0&&(be=2),B.morphAttributes.color!==void 0&&(be=3);let Xe,K,ve,Ee;if(ne){let oe=Zn[ne];Xe=oe.vertexShader,K=oe.fragmentShader}else{Xe=_.vertexShader,K=_.fragmentShader;let oe=o.getVertexShaderStage(_),ze=o.getFragmentShaderStage(_);o.update(_,oe,ze),ve=oe.id,Ee=ze.id}let Ue=s.getRenderTarget(),de=s.state.buffers.depth.getReversed(),Le=F.isInstancedMesh===!0,pt=F.isBatchedMesh===!0,Oe=!!_.map,qe=!!_.matcap,it=!!G,te=it&&G.isPMREMTexture===!0,pe=!!_.aoMap,ce=!!_.lightMap,we=!!_.bumpMap&&_.wireframe===!1,ge=!!_.normalMap,Ve=!!_.displacementMap,Ce=!!_.emissiveMap,Ze=!!_.metalnessMap,Je=!!_.roughnessMap,et=_.anisotropy>0,I=_.clearcoat>0,St=_.diffuseRoughness>0,$e=_.dispersion>0,ct=_.retroreflectivity>0,fe=_.iridescence>0,vt=_.sheen>0,Be=_.transmission>0,Fe=et&&!!_.anisotropyMap,R=I&&!!_.clearcoatMap,y=I&&!!_.clearcoatNormalMap,O=I&&!!_.clearcoatRoughnessMap,se=St&&!!_.diffuseRoughnessMap,Q=fe&&!!_.iridescenceMap,ue=fe&&!!_.iridescenceThicknessMap,_e=vt&&!!_.sheenColorMap,J=vt&&!!_.sheenRoughnessMap,$=!!_.specularMap,he=!!_.specularColorMap,V=!!_.specularIntensityMap,w=Be&&!!_.transmissionMap,U=Be&&!!_.thicknessMap,Y=!!_.gradientMap,j=!!_.alphaMap,ae=_.alphaTest>0,re=!!_.alphaHash,Te=!!_.extensions,ee=Xn;_.toneMapped&&(Ue===null||Ue.isXRRenderTarget===!0)&&(ee=s.toneMapping);let Re=te?G.isCompressedCubeTexture?G.image[0].mipmaps:G.mipmaps:null,Ae={shaderID:ne,shaderType:_.type,shaderName:_.name,vertexShader:Xe,fragmentShader:K,defines:_.defines,customVertexShaderID:ve,customFragmentShaderID:Ee,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:X,batching:pt,batchingColor:pt&&F._colorsTexture!==null,instancing:Le,instancingColor:Le&&F.instanceColor!==null,instancingMorph:Le&&F.morphTexture!==null,outputColorSpace:Ue===null?s.outputColorSpace:Ue.isXRRenderTarget===!0?Ue.texture.colorSpace:tt.workingColorSpace,alphaToCoverage:!!_.alphaToCoverage,map:Oe,matcap:qe,envMap:it,envMapMode:it&&G.mapping,envMapPMREM:te,envMapMaxLod:te?Re.length-1:null,envMapSize:te?Re[0].width:null,aoMap:pe,lightMap:ce,bumpMap:we,normalMap:ge,displacementMap:Ve,emissiveMap:Ce,normalMapObjectSpace:ge&&_.normalMapType===dd,normalMapTangentSpace:ge&&_.normalMapType===il,packedNormalMap:ge&&_.normalMapType===il&&bx(_.normalMap.format),metalnessMap:Ze,roughnessMap:Je,anisotropy:et,anisotropyMap:Fe,clearcoat:I,clearcoatMap:R,clearcoatNormalMap:y,clearcoatRoughnessMap:O,diffuseRoughness:St,diffuseRoughnessMap:se,dispersion:$e,retroreflection:ct,iridescence:fe,iridescenceMap:Q,iridescenceThicknessMap:ue,sheen:vt,sheenColorMap:_e,sheenRoughnessMap:J,specularMap:$,specularColorMap:he,specularIntensityMap:V,transmission:Be,transmissionMap:w,thicknessMap:U,gradientMap:Y,opaque:_.transparent===!1&&_.blending===Us&&_.alphaToCoverage===!1,alphaMap:j,alphaTest:ae,alphaHash:re,combine:_.combine,mapUv:Oe&&f(_.map.channel),aoMapUv:pe&&f(_.aoMap.channel),lightMapUv:ce&&f(_.lightMap.channel),bumpMapUv:we&&f(_.bumpMap.channel),normalMapUv:ge&&f(_.normalMap.channel),displacementMapUv:Ve&&f(_.displacementMap.channel),emissiveMapUv:Ce&&f(_.emissiveMap.channel),metalnessMapUv:Ze&&f(_.metalnessMap.channel),roughnessMapUv:Je&&f(_.roughnessMap.channel),anisotropyMapUv:Fe&&f(_.anisotropyMap.channel),clearcoatMapUv:R&&f(_.clearcoatMap.channel),clearcoatNormalMapUv:y&&f(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:O&&f(_.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:se&&f(_.diffuseRoughnessMap.channel),iridescenceMapUv:Q&&f(_.iridescenceMap.channel),iridescenceThicknessMapUv:ue&&f(_.iridescenceThicknessMap.channel),sheenColorMapUv:_e&&f(_.sheenColorMap.channel),sheenRoughnessMapUv:J&&f(_.sheenRoughnessMap.channel),specularMapUv:$&&f(_.specularMap.channel),specularColorMapUv:he&&f(_.specularColorMap.channel),specularIntensityMapUv:V&&f(_.specularIntensityMap.channel),transmissionMapUv:w&&f(_.transmissionMap.channel),thicknessMapUv:U&&f(_.thicknessMap.channel),alphaMapUv:j&&f(_.alphaMap.channel),vertexTangents:!!B.attributes.tangent&&(ge||et),vertexNormals:!!B.attributes.normal,vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!B.attributes.color&&B.attributes.color.itemSize===4,pointsUvs:F.isPoints===!0&&!!B.attributes.uv&&(Oe||j),fog:!!P,useFog:_.fog===!0,fogExp2:!!P&&P.isFogExp2,flatShading:_.wireframe===!1&&(_.flatShading===!0||B.attributes.normal===void 0&&ge===!1&&(_.isMeshLambertMaterial||_.isMeshPhongMaterial||_.isMeshStandardMaterial||_.isMeshPhysicalMaterial)),sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:h,reversedDepthBuffer:de,skinning:F.isSkinnedMesh===!0,hasPositionAttribute:B.attributes.position!==void 0,morphTargets:B.morphAttributes.position!==void 0,morphNormals:B.morphAttributes.normal!==void 0,morphColors:B.morphAttributes.color!==void 0,morphTargetsCount:me,morphTextureStride:be,numSunLights:T.sun.length,numDirLights:T.directional.length,numPointLights:T.point.length,numSpotLights:T.spot.length,numSpotLightMaps:T.spotLightMap.length,numRectAreaLights:T.rectArea.length,numHemiLights:T.hemi.length,numSunLightShadows:T.sunShadowMap.length,numDirLightShadows:T.directionalShadowMap.length,numPointLightShadows:T.pointShadowMap.length,numSpotLightShadows:T.spotShadowMap.length,numSpotLightShadowsWithMaps:T.numSpotLightShadowsWithMaps,numLightProbeGrids:k.filter(oe=>oe.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:_.dithering,shadowMapEnabled:s.shadowMap.enabled&&D.length>0,shadowMapType:s.shadowMap.type,toneMapping:ee,decodeVideoTexture:Oe&&_.map.isVideoTexture===!0&&tt.getTransfer(_.map.colorSpace)===dt,decodeVideoTextureEmissive:Ce&&_.emissiveMap.isVideoTexture===!0&&tt.getTransfer(_.emissiveMap.colorSpace)===dt,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===xn,flipSided:_.side===jt,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionClipCullDistance:Te&&_.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Te&&_.extensions.multiDraw===!0||pt)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:_.customProgramCacheKey()};return Ae.vertexUv1s=l.has(1),Ae.vertexUv2s=l.has(2),Ae.vertexUv3s=l.has(3),l.clear(),Ae}function x(_){let T=[];if(_.shaderID?T.push(_.shaderID):(T.push(_.customVertexShaderID),T.push(_.customFragmentShaderID)),_.defines!==void 0)for(let D in _.defines)T.push(D),T.push(_.defines[D]);return _.isRawShaderMaterial===!1&&(p(T,_),m(T,_)),T.push(_.customProgramCacheKey),T.join()}function p(_,T){_.push(T.precision),_.push(T.outputColorSpace),_.push(T.envMapMode),_.push(T.envMapPMREM),_.push(T.envMapMaxLod),_.push(T.envMapSize),_.push(T.mapUv),_.push(T.alphaMapUv),_.push(T.lightMapUv),_.push(T.aoMapUv),_.push(T.bumpMapUv),_.push(T.normalMapUv),_.push(T.displacementMapUv),_.push(T.emissiveMapUv),_.push(T.metalnessMapUv),_.push(T.roughnessMapUv),_.push(T.anisotropyMapUv),_.push(T.clearcoatMapUv),_.push(T.clearcoatNormalMapUv),_.push(T.clearcoatRoughnessMapUv),_.push(T.diffuseRoughnessMapUv),_.push(T.iridescenceMapUv),_.push(T.iridescenceThicknessMapUv),_.push(T.sheenColorMapUv),_.push(T.sheenRoughnessMapUv),_.push(T.specularMapUv),_.push(T.specularColorMapUv),_.push(T.specularIntensityMapUv),_.push(T.transmissionMapUv),_.push(T.thicknessMapUv),_.push(T.combine),_.push(T.fogExp2),_.push(T.sizeAttenuation),_.push(T.morphTargetsCount),_.push(T.numSunLights),_.push(T.numDirLights),_.push(T.numPointLights),_.push(T.numSpotLights),_.push(T.numSpotLightMaps),_.push(T.numHemiLights),_.push(T.numRectAreaLights),_.push(T.numSunLightShadows),_.push(T.numDirLightShadows),_.push(T.numPointLightShadows),_.push(T.numSpotLightShadows),_.push(T.numSpotLightShadowsWithMaps),_.push(T.numLightProbeGrids),_.push(T.shadowMapType),_.push(T.toneMapping),_.push(T.numClippingPlanes),_.push(T.numClipIntersection),_.push(T.depthPacking)}function m(_,T){a.disableAll(),T.instancing&&a.enable(0),T.instancingColor&&a.enable(1),T.instancingMorph&&a.enable(2),T.matcap&&a.enable(3),T.envMap&&a.enable(4),T.normalMapObjectSpace&&a.enable(5),T.normalMapTangentSpace&&a.enable(6),T.clearcoat&&a.enable(7),T.iridescence&&a.enable(8),T.alphaTest&&a.enable(9),T.vertexColors&&a.enable(10),T.vertexAlphas&&a.enable(11),T.vertexUv1s&&a.enable(12),T.vertexUv2s&&a.enable(13),T.vertexUv3s&&a.enable(14),T.vertexTangents&&a.enable(15),T.anisotropy&&a.enable(16),T.alphaHash&&a.enable(17),T.batching&&a.enable(18),T.dispersion&&a.enable(19),T.retroreflection&&a.enable(24),T.diffuseRoughness&&a.enable(25),T.batchingColor&&a.enable(20),T.gradientMap&&a.enable(21),T.packedNormalMap&&a.enable(22),T.vertexNormals&&a.enable(23),_.push(a.mask),a.disableAll(),T.fog&&a.enable(0),T.useFog&&a.enable(1),T.flatShading&&a.enable(2),T.logarithmicDepthBuffer&&a.enable(3),T.reversedDepthBuffer&&a.enable(4),T.skinning&&a.enable(5),T.morphTargets&&a.enable(6),T.morphNormals&&a.enable(7),T.morphColors&&a.enable(8),T.premultipliedAlpha&&a.enable(9),T.shadowMapEnabled&&a.enable(10),T.doubleSided&&a.enable(11),T.flipSided&&a.enable(12),T.useDepthPacking&&a.enable(13),T.dithering&&a.enable(14),T.transmission&&a.enable(15),T.sheen&&a.enable(16),T.opaque&&a.enable(17),T.pointsUvs&&a.enable(18),T.decodeVideoTexture&&a.enable(19),T.decodeVideoTextureEmissive&&a.enable(20),T.alphaToCoverage&&a.enable(21),T.numLightProbeGrids>0&&a.enable(22),T.hasPositionAttribute&&a.enable(23),_.push(a.mask)}function b(_){let T=d[_.type],D;if(T){let C=Zn[T];D=Rd.clone(C.uniforms)}else D=_.uniforms;return D}function E(_,T){let D=u.get(T);return D!==void 0?++D.usedTimes:(D=new Mx(s,T,_,i),c.push(D),u.set(T,D)),D}function S(_){if(--_.usedTimes===0){let T=c.indexOf(_);c[T]=c[c.length-1],c.pop(),u.delete(_.cacheKey),_.destroy()}}function A(_){o.remove(_)}function M(){o.dispose()}return{getParameters:g,getProgramCacheKey:x,getUniforms:b,acquireProgram:E,releaseProgram:S,releaseShaderCache:A,programs:c,dispose:M}}function Ax(){let s=new WeakMap;function e(a){return s.has(a)}function t(a){let o=s.get(a);return o===void 0&&(o={},s.set(a,o)),o}function n(a){s.delete(a)}function i(a,o,l){s.get(a)[o]=l}function r(){s=new WeakMap}return{has:e,get:t,remove:n,update:i,dispose:r}}function wx(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.material.id!==e.material.id?s.material.id-e.material.id:s.materialVariant!==e.materialVariant?s.materialVariant-e.materialVariant:s.z!==e.z?s.z-e.z:s.id-e.id}function Kd(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.z!==e.z?e.z-s.z:s.id-e.id}function Zd(){let s=[],e=0,t=[],n=[],i=[];function r(){e=0,t.length=0,n.length=0,i.length=0}function a(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function o(d,f,g,x,p,m){let b=s[e];return b===void 0?(b={id:d.id,object:d,geometry:f,material:g,materialVariant:a(d),groupOrder:x,renderOrder:d.renderOrder,z:p,group:m},s[e]=b):(b.id=d.id,b.object=d,b.geometry=f,b.material=g,b.materialVariant=a(d),b.groupOrder=x,b.renderOrder=d.renderOrder,b.z=p,b.group=m),e++,b}function l(d,f,g,x,p,m,b){b.reversedDepth===!0&&(p=-p);let E=o(d,f,g,x,p,m);g.transmission>0?n.push(E):g.transparent===!0?i.push(E):t.push(E)}function c(d,f,g,x,p,m){let b=o(d,f,g,x,p,m);g.transmission>0?n.unshift(b):g.transparent===!0?i.unshift(b):t.unshift(b)}function u(d,f){t.length>1&&t.sort(d||wx),n.length>1&&n.sort(f||Kd),i.length>1&&i.sort(f||Kd)}function h(){for(let d=e,f=s.length;d<f;d++){let g=s[d];if(g.id===null)break;g.id=null,g.object=null,g.geometry=null,g.material=null,g.group=null}}return{opaque:t,transmissive:n,transparent:i,init:r,push:l,unshift:c,finish:h,sort:u}}function Ex(){let s=new WeakMap;function e(n,i){let r=s.get(n),a;return r===void 0?(a=new Zd,s.set(n,[a])):i>=r.length?(a=new Zd,r.push(a)):a=r[i],a}function t(){s=new WeakMap}return{get:e,dispose:t}}function Rx(){let s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new N,color:new Ge};break;case"SpotLight":t={position:new N,direction:new N,color:new Ge,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new N,color:new Ge,distance:0,decay:0};break;case"HemisphereLight":t={direction:new N,skyColor:new Ge,groundColor:new Ge};break;case"RectAreaLight":t={color:new Ge,position:new N,halfWidth:new N,halfHeight:new N};break}return s[e.id]=t,t}}}function Cx(){let s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new le};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new le};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new le,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[e.id]=t,t}}}var Ix=0;function Px(s,e){return(e.castShadow?2:0)-(s.castShadow?2:0)+(e.map?1:0)-(s.map?1:0)}function Lx(s){let e=new Rx,t=Cx(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},i=new N,r=new Ye,a=new Ye;function o(c){let u=0,h=0,d=0,f=0,g=0,x=0,p=0,m=0,b=0,E=0,S=0,A=0,M=0,_=0,T=0,D=0;c.sort(Px);for(let F=0,k=c.length;F<k;F++){let P=c[F],B=P.color,W=P.intensity,Z=P.distance,G=null;if(P.shadow&&P.shadow.map&&(P.shadow.map.texture.format===wi?G=P.shadow.map.texture:G=P.shadow.map.depthTexture||P.shadow.map.texture),P.isAmbientLight)u+=B.r*W,h+=B.g*W,d+=B.b*W;else if(P.isSunLight){let ne=e.get(P);if(ne.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let X=P.shadow,ie=t.get(P);ie.shadowIntensity=X.intensity,ie.shadowBias=X.bias,ie.shadowNormalBias=X.normalBias,ie.shadowRadius=X.radius,ie.shadowMapSize.copy(X.mapSize).multiply(X.getFrameExtents()),n.sunShadow[g]=ie,n.sunShadowMap[g]=G;let me=X.getViewportCount();for(let be=0;be<me;be++)n.sunShadowMatrix[x+be]=X.getMatrix(be),n.sunShadowCascade[x+be]=X._cascadeData[be];x+=me,g++}n.sun[f]=ne,f++}else if(P.isDirectionalLight){let ne=e.get(P);if(ne.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let X=P.shadow,ie=t.get(P);ie.shadowIntensity=X.intensity,ie.shadowBias=X.bias,ie.shadowNormalBias=X.normalBias,ie.shadowRadius=X.radius,ie.shadowMapSize=X.mapSize,n.directionalShadow[p]=ie,n.directionalShadowMap[p]=G,n.directionalShadowMatrix[p]=P.shadow.matrix,A++}n.directional[p]=ne,p++}else if(P.isSpotLight){let ne=e.get(P);ne.position.setFromMatrixPosition(P.matrixWorld),ne.color.copy(B).multiplyScalar(W),ne.distance=Z,ne.coneCos=Math.cos(P.angle),ne.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),ne.decay=P.decay,n.spot[b]=ne;let X=P.shadow;if(P.map&&(n.spotLightMap[T]=P.map,T++,X.updateMatrices(P),P.castShadow&&D++),n.spotLightMatrix[b]=X.matrix,P.castShadow){let ie=t.get(P);ie.shadowIntensity=X.intensity,ie.shadowBias=X.bias,ie.shadowNormalBias=X.normalBias,ie.shadowRadius=X.radius,ie.shadowMapSize=X.mapSize,n.spotShadow[b]=ie,n.spotShadowMap[b]=G,_++}b++}else if(P.isRectAreaLight){let ne=e.get(P);ne.color.copy(B).multiplyScalar(W),ne.halfWidth.set(P.width*.5,0,0),ne.halfHeight.set(0,P.height*.5,0),n.rectArea[E]=ne,E++}else if(P.isPointLight){let ne=e.get(P);if(ne.color.copy(P.color).multiplyScalar(P.intensity),ne.distance=P.distance,ne.decay=P.decay,P.castShadow){let X=P.shadow,ie=t.get(P);ie.shadowIntensity=X.intensity,ie.shadowBias=X.bias,ie.shadowNormalBias=X.normalBias,ie.shadowRadius=X.radius,ie.shadowMapSize=X.mapSize,ie.shadowCameraNear=X.camera.near,ie.shadowCameraFar=X.camera.far,n.pointShadow[m]=ie,n.pointShadowMap[m]=G,n.pointShadowMatrix[m]=P.shadow.matrix,M++}n.point[m]=ne,m++}else if(P.isHemisphereLight){let ne=e.get(P);ne.skyColor.copy(P.color).multiplyScalar(W),ne.groundColor.copy(P.groundColor).multiplyScalar(W),n.hemi[S]=ne,S++}}E>0&&(s.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=Me.LTC_FLOAT_1,n.rectAreaLTC2=Me.LTC_FLOAT_2):(n.rectAreaLTC1=Me.LTC_HALF_1,n.rectAreaLTC2=Me.LTC_HALF_2)),n.ambient[0]=u,n.ambient[1]=h,n.ambient[2]=d;let C=n.hash;(C.sunLength!==f||C.directionalLength!==p||C.pointLength!==m||C.spotLength!==b||C.rectAreaLength!==E||C.hemiLength!==S||C.numSunShadows!==g||C.numDirectionalShadows!==A||C.numPointShadows!==M||C.numSpotShadows!==_||C.numSpotMaps!==T)&&(n.sun.length=f,n.directional.length=p,n.spot.length=b,n.rectArea.length=E,n.point.length=m,n.hemi.length=S,n.sunShadow.length=g,n.sunShadowMap.length=g,n.sunShadowMatrix.length=x,n.sunShadowCascade.length=x,n.directionalShadow.length=A,n.directionalShadowMap.length=A,n.directionalShadowMatrix.length=A,n.pointShadow.length=M,n.pointShadowMap.length=M,n.pointShadowMatrix.length=M,n.spotShadow.length=_,n.spotShadowMap.length=_,n.spotLightMatrix.length=_+T-D,n.spotLightMap.length=T,n.numSpotLightShadowsWithMaps=D,C.sunLength=f,C.directionalLength=p,C.pointLength=m,C.spotLength=b,C.rectAreaLength=E,C.hemiLength=S,C.numSunShadows=g,C.numDirectionalShadows=A,C.numPointShadows=M,C.numSpotShadows=_,C.numSpotMaps=T,n.version=Ix++)}function l(c,u){let h=0,d=0,f=0,g=0,x=0,p=0,m=u.matrixWorldInverse;for(let b=0,E=c.length;b<E;b++){let S=c[b];if(S.isSunLight){let A=n.sun[h];A.direction.setFromMatrixPosition(S.matrixWorld),A.direction.transformDirection(m),h++}else if(S.isDirectionalLight){let A=n.directional[d];A.direction.setFromMatrixPosition(S.matrixWorld),i.setFromMatrixPosition(S.target.matrixWorld),A.direction.sub(i),A.direction.transformDirection(m),d++}else if(S.isSpotLight){let A=n.spot[g];A.position.setFromMatrixPosition(S.matrixWorld),A.position.applyMatrix4(m),A.direction.setFromMatrixPosition(S.matrixWorld),i.setFromMatrixPosition(S.target.matrixWorld),A.direction.sub(i),A.direction.transformDirection(m),g++}else if(S.isRectAreaLight){let A=n.rectArea[x];A.position.setFromMatrixPosition(S.matrixWorld),A.position.applyMatrix4(m),a.identity(),r.copy(S.matrixWorld),r.premultiply(m),a.extractRotation(r),A.halfWidth.set(S.width*.5,0,0),A.halfHeight.set(0,S.height*.5,0),A.halfWidth.applyMatrix4(a),A.halfHeight.applyMatrix4(a),x++}else if(S.isPointLight){let A=n.point[f];A.position.setFromMatrixPosition(S.matrixWorld),A.position.applyMatrix4(m),f++}else if(S.isHemisphereLight){let A=n.hemi[p];A.direction.setFromMatrixPosition(S.matrixWorld),A.direction.transformDirection(m),p++}}}return{setup:o,setupView:l,state:n}}function Jd(s){let e=new Lx(s),t=[],n=[],i=[];function r(h){u.camera=h,t.length=0,n.length=0,i.length=0}function a(h){h.isLightProbeGrid?i.push(h):t.push(h)}function o(h){n.push(h)}function l(){e.setup(t),i.sort((h,d)=>h.priority-d.priority||h.id-d.id)}function c(h){e.setupView(t,h)}let u={lightsArray:t,shadowsArray:n,lightProbeGridArray:i,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:u,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function Nx(s){let e=new WeakMap;function t(i,r=0){let a=e.get(i),o;return a===void 0?(o=new Jd(s),e.set(i,[o])):r>=a.length?(o=new Jd(s),a.push(o)):o=a[r],o}function n(){e=new WeakMap}return{get:t,dispose:n}}var Dx=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,Ux=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,Fx=[new N(1,0,0),new N(-1,0,0),new N(0,1,0),new N(0,-1,0),new N(0,0,1),new N(0,0,-1)],Ox=[new N(0,-1,0),new N(0,-1,0),new N(0,0,1),new N(0,0,-1),new N(0,-1,0),new N(0,-1,0)],$d=new Ye,ia=new N,Yc=new N;function Bx(s,e,t){let n=new Si,i=new le,r=new le,a=new lt,o=new lo,l=new co,c={},u=t.maxTextureSize,h={[Wn]:jt,[jt]:Wn,[xn]:xn},d=new Gn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new le},radius:{value:4}},vertexShader:Dx,fragmentShader:Ux}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let g=new Ct;g.setAttribute("position",new kt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new zt(g,d),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Wi;let m=this.type;this.render=function(M,_,T){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||M.length===0)return;this.type===Hh&&(De("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Wi);let D=s.getRenderTarget(),C=s.getActiveCubeFace(),F=s.getActiveMipmapLevel(),k=s.state;k.setBlending(Xi),k.buffers.depth.getReversed()===!0?k.buffers.color.setClear(0,0,0,0):k.buffers.color.setClear(1,1,1,1),k.buffers.depth.setTest(!0),k.setScissorTest(!1);let P=m!==this.type;P&&_.traverse(function(B){B.material&&(Array.isArray(B.material)?B.material.forEach(W=>W.needsUpdate=!0):B.material.needsUpdate=!0)});for(let B=0,W=M.length;B<W;B++){let Z=M[B],G=Z.shadow;if(G===void 0){De("WebGLShadowMap:",Z,"has no shadow.");continue}if(G.autoUpdate===!1&&G.needsUpdate===!1)continue;i.copy(G.mapSize);let ne=G.getFrameExtents();i.multiply(ne),r.copy(G.mapSize),(i.x>u||i.y>u)&&(i.x>u&&(r.x=Math.floor(u/ne.x),i.x=r.x*ne.x,G.mapSize.x=r.x),i.y>u&&(r.y=Math.floor(u/ne.y),i.y=r.y*ne.y,G.mapSize.y=r.y));let X=s.state.buffers.depth.getReversed();if(G.camera._reversedDepth=X,G.map===null||P===!0){if(G.map!==null&&(G.map.depthTexture!==null&&(G.map.depthTexture.dispose(),G.map.depthTexture=null),G.map.dispose()),this.type===Ds){if(Z.isPointLight){De("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}G.map=new cn(i.x,i.y,{format:wi,type:Pn,minFilter:Dt,magFilter:Dt,generateMipmaps:!1}),G.map.texture.name=Z.name+".shadowMap",G.map.depthTexture=new oi(i.x,i.y,Qt),G.map.depthTexture.name=Z.name+".shadowMapDepth",G.map.depthTexture.format=zn,G.map.depthTexture.compareFunction=null,G.map.depthTexture.minFilter=yt,G.map.depthTexture.magFilter=yt}else Z.isPointLight?(G.map=new ra(i.x),G.map.depthTexture=new Sr(i.x,In)):(G.map=new cn(i.x,i.y),G.map.depthTexture=new oi(i.x,i.y,In)),G.map.depthTexture.name=Z.name+".shadowMap",G.map.depthTexture.format=zn,this.type===Wi?(G.map.depthTexture.compareFunction=X?Dc:Nc,G.map.depthTexture.minFilter=Dt,G.map.depthTexture.magFilter=Dt):(G.map.depthTexture.compareFunction=null,G.map.depthTexture.minFilter=yt,G.map.depthTexture.magFilter=yt);G.camera.updateProjectionMatrix()}G.map.isWebGLCubeRenderTarget!==!0&&(G.map.width!==i.x||G.map.height!==i.y)&&G.map.setSize(i.x,i.y);let ie=G.map.isWebGLCubeRenderTarget?6:G.getViewportCount();Z.isPointLight!==!0&&G.updateMatrices(Z,T);let me=(G.camera.layers.mask&4294967294)!==0?G.camera.layers:T.layers;for(let be=0;be<ie;be++){let Xe=G.getCamera(be);if(Z.isPointLight){let K=G.camera,ve=G.matrix,Ee=Z.distance||K.far;Ee!==K.far&&(K.far=Ee,K.updateProjectionMatrix()),ia.setFromMatrixPosition(Z.matrixWorld),K.position.copy(ia),Yc.copy(K.position),Yc.add(Fx[be]),K.up.copy(Ox[be]),K.lookAt(Yc),K.updateMatrixWorld(),ve.makeTranslation(-ia.x,-ia.y,-ia.z),$d.multiplyMatrices(K.projectionMatrix,K.matrixWorldInverse),G._frustum.setFromProjectionMatrix($d,K.coordinateSystem,K.reversedDepth)}if(G.map.isWebGLCubeRenderTarget)s.setRenderTarget(G.map,be),s.clear();else{be===0&&(s.setRenderTarget(G.map),s.clear());let K=G.getViewport(be);a.set(r.x*K.x,r.y*K.y,r.x*K.z,r.y*K.w),k.viewport(a)}n=G.getFrustum(be),S(_,T,Xe,Z,me,this.type)}G.isPointLightShadow!==!0&&this.type===Ds&&b(G,T),G.needsUpdate=!1}m=this.type,p.needsUpdate=!1,s.setRenderTarget(D,C,F)};function b(M,_){let T=e.update(x);d.defines.VSM_SAMPLES!==M.blurSamples&&(d.defines.VSM_SAMPLES=M.blurSamples,f.defines.VSM_SAMPLES=M.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),M.mapPass===null?M.mapPass=new cn(i.x,i.y,{format:wi,type:Pn}):(M.mapPass.width!==M.map.width||M.mapPass.height!==M.map.height)&&M.mapPass.setSize(M.map.width,M.map.height),d.uniforms.shadow_pass.value=M.map.depthTexture,d.uniforms.resolution.value.set(M.map.width,M.map.height),d.uniforms.radius.value=M.radius,s.setRenderTarget(M.mapPass),s.clear(),s.renderBufferDirect(_,null,T,d,x,null),f.uniforms.shadow_pass.value=M.mapPass.texture,f.uniforms.resolution.value.set(M.map.width,M.map.height),f.uniforms.radius.value=M.radius,s.setRenderTarget(M.map),s.clear(),s.renderBufferDirect(_,null,T,f,x,null)}function E(M,_,T,D){let C=null,F=T.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(F!==void 0)C=F;else if(C=T.isPointLight===!0?l:o,s.localClippingEnabled&&_.clipShadows===!0&&Array.isArray(_.clippingPlanes)&&_.clippingPlanes.length!==0||_.displacementMap&&_.displacementScale!==0||_.alphaMap&&_.alphaTest>0||_.map&&_.alphaTest>0||_.alphaToCoverage===!0){let k=C.uuid,P=_.uuid,B=c[k];B===void 0&&(B={},c[k]=B);let W=B[P];W===void 0&&(W=C.clone(),B[P]=W,_.addEventListener("dispose",A)),C=W}if(C.visible=_.visible,C.wireframe=_.wireframe,D===Ds?C.side=_.shadowSide!==null?_.shadowSide:_.side:C.side=_.shadowSide!==null?_.shadowSide:h[_.side],C.alphaMap=_.alphaMap,C.alphaTest=_.alphaToCoverage===!0?.5:_.alphaTest,C.map=_.map,C.clipShadows=_.clipShadows,C.clippingPlanes=_.clippingPlanes,C.clipIntersection=_.clipIntersection,C.displacementMap=_.displacementMap,C.displacementScale=_.displacementScale,C.displacementBias=_.displacementBias,C.wireframeLinewidth=_.wireframeLinewidth,C.linewidth=_.linewidth,T.isPointLight===!0&&C.isMeshDistanceMaterial===!0){let k=s.properties.get(C);k.light=T}return C}function S(M,_,T,D,C,F){if(M.visible===!1)return;if(M.layers.test(C)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&F===Ds)&&(!M.frustumCulled||M.intersectsFrustum(n))){M.modelViewMatrix.multiplyMatrices(T.matrixWorldInverse,M.matrixWorld);let B=e.update(M),W=M.material;if(Array.isArray(W)){let Z=B.groups;for(let G=0,ne=Z.length;G<ne;G++){let X=Z[G],ie=W[X.materialIndex];if(ie&&ie.visible){let me=E(M,ie,D,F);M.onBeforeShadow(s,M,_,T,B,me,X),s.renderBufferDirect(T,null,B,me,M,X),M.onAfterShadow(s,M,_,T,B,me,X)}}}else if(W.visible){let Z=E(M,W,D,F);M.onBeforeShadow(s,M,_,T,B,Z,null),s.renderBufferDirect(T,null,B,Z,M,null),M.onAfterShadow(s,M,_,T,B,Z,null)}}let P=M.children;for(let B=0,W=P.length;B<W;B++)S(P[B],_,T,D,C,F)}function A(M){M.target.removeEventListener("dispose",A);for(let T in c){let D=c[T],C=M.target.uuid;C in D&&(D[C].dispose(),delete D[C])}}}function zx(s,e){function t(){let w=!1,U=new lt,Y=null,j=new lt(0,0,0,0);return{setMask:function(ae){Y!==ae&&!w&&(s.colorMask(ae,ae,ae,ae),Y=ae)},setLocked:function(ae){w=ae},setClear:function(ae,re,Te,ee,Re){Re===!0&&(ae*=ee,re*=ee,Te*=ee),U.set(ae,re,Te,ee),j.equals(U)===!1&&(s.clearColor(ae,re,Te,ee),j.copy(U))},reset:function(){w=!1,Y=null,j.set(-1,0,0,0)}}}function n(){let w=!1,U=!1,Y=null,j=null,ae=null;return{setReversed:function(re){if(U!==re){let Te=e.get("EXT_clip_control");re?Te.clipControlEXT(Te.LOWER_LEFT_EXT,Te.ZERO_TO_ONE_EXT):Te.clipControlEXT(Te.LOWER_LEFT_EXT,Te.NEGATIVE_ONE_TO_ONE_EXT),U=re;let ee=ae;ae=null,this.setClear(ee)}},getReversed:function(){return U},setTest:function(re){re?de(s.DEPTH_TEST):Le(s.DEPTH_TEST)},setMask:function(re){Y!==re&&!w&&(s.depthMask(re),Y=re)},setFunc:function(re){if(U&&(re=Sd[re]),j!==re){switch(re){case Va:s.depthFunc(s.NEVER);break;case Wa:s.depthFunc(s.ALWAYS);break;case Xa:s.depthFunc(s.LESS);break;case hs:s.depthFunc(s.LEQUAL);break;case qa:s.depthFunc(s.EQUAL);break;case Ya:s.depthFunc(s.GEQUAL);break;case Ka:s.depthFunc(s.GREATER);break;case Za:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}j=re}},setLocked:function(re){w=re},setClear:function(re){ae!==re&&(ae=re,U&&(re=1-re),s.clearDepth(re))},reset:function(){w=!1,Y=null,j=null,ae=null,U=!1}}}function i(){let w=!1,U=null,Y=null,j=null,ae=null,re=null,Te=null,ee=null,Re=null;return{setTest:function(Ae){w||(Ae?de(s.STENCIL_TEST):Le(s.STENCIL_TEST))},setMask:function(Ae){U!==Ae&&!w&&(s.stencilMask(Ae),U=Ae)},setFunc:function(Ae,oe,ze){(Y!==Ae||j!==oe||ae!==ze)&&(s.stencilFunc(Ae,oe,ze),Y=Ae,j=oe,ae=ze)},setOp:function(Ae,oe,ze){(re!==Ae||Te!==oe||ee!==ze)&&(s.stencilOp(Ae,oe,ze),re=Ae,Te=oe,ee=ze)},setLocked:function(Ae){w=Ae},setClear:function(Ae){Re!==Ae&&(s.clearStencil(Ae),Re=Ae)},reset:function(){w=!1,U=null,Y=null,j=null,ae=null,re=null,Te=null,ee=null,Re=null}}}let r=new t,a=new n,o=new i,l={},c=new WeakMap,u={},h={},d={},f=new WeakMap,g=[],x=null,p=!1,m=null,b=null,E=null,S=null,A=null,M=null,_=null,T=new Ge(0,0,0),D=0,C=!1,F=null,k=null,P=null,B=null,W=null,Z=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS),G=!1,ne=0,X=s.getParameter(s.VERSION);X.indexOf("WebGL")!==-1?(ne=parseFloat(/^WebGL (\d)/.exec(X)[1]),G=ne>=1):X.indexOf("OpenGL ES")!==-1&&(ne=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),G=ne>=2);let ie=null,me={},be=s.getParameter(s.SCISSOR_BOX),Xe=s.getParameter(s.VIEWPORT),K=new lt().fromArray(be),ve=new lt().fromArray(Xe);function Ee(w,U,Y,j){let ae=new Uint8Array(4),re=s.createTexture();s.bindTexture(w,re),s.texParameteri(w,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(w,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Te=0;Te<Y;Te++)w===s.TEXTURE_3D||w===s.TEXTURE_2D_ARRAY?s.texImage3D(U,0,s.RGBA,1,1,j,0,s.RGBA,s.UNSIGNED_BYTE,ae):s.texImage2D(U+Te,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,ae);return re}let Ue={};Ue[s.TEXTURE_2D]=Ee(s.TEXTURE_2D,s.TEXTURE_2D,1),Ue[s.TEXTURE_CUBE_MAP]=Ee(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),Ue[s.TEXTURE_2D_ARRAY]=Ee(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),Ue[s.TEXTURE_3D]=Ee(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),de(s.DEPTH_TEST),a.setFunc(hs),ge(!1),Ve(hc),de(s.CULL_FACE),ce(Xi);function de(w){u[w]!==!0&&(s.enable(w),u[w]=!0)}function Le(w){u[w]!==!1&&(s.disable(w),u[w]=!1)}function pt(w,U){return w===s.FRAMEBUFFER?d[s.DRAW_FRAMEBUFFER]===U&&d[s.READ_FRAMEBUFFER]===U?!1:(s.bindFramebuffer(s.FRAMEBUFFER,U),d[s.DRAW_FRAMEBUFFER]=U,d[s.READ_FRAMEBUFFER]=U,!0):d[w]===U?!1:(s.bindFramebuffer(w,U),d[w]=U,!0)}function Oe(w){return w===s.FRAMEBUFFER&&(w=s.DRAW_FRAMEBUFFER),d[w]||null}function qe(w,U){let Y=g,j=!1;if(w){Y=f.get(U),Y===void 0&&(Y=[],f.set(U,Y));let ae=w.textures;if(Y.length!==ae.length||Y[0]!==s.COLOR_ATTACHMENT0){for(let re=0,Te=ae.length;re<Te;re++)Y[re]=s.COLOR_ATTACHMENT0+re;Y.length=ae.length,j=!0}}else Y[0]!==s.BACK&&(Y[0]=s.BACK,j=!0);j&&s.drawBuffers(Y)}function it(w){return x!==w?(s.useProgram(w),x=w,!0):!1}let te={[qi]:s.FUNC_ADD,[Wh]:s.FUNC_SUBTRACT,[Xh]:s.FUNC_REVERSE_SUBTRACT};te[qh]=s.MIN,te[Yh]=s.MAX;let pe={[Kh]:s.ZERO,[Zh]:s.ONE,[Jh]:s.SRC_COLOR,[mc]:s.SRC_ALPHA,[nd]:s.SRC_ALPHA_SATURATE,[ed]:s.DST_COLOR,[jh]:s.DST_ALPHA,[$h]:s.ONE_MINUS_SRC_COLOR,[gc]:s.ONE_MINUS_SRC_ALPHA,[td]:s.ONE_MINUS_DST_COLOR,[Qh]:s.ONE_MINUS_DST_ALPHA,[id]:s.CONSTANT_COLOR,[sd]:s.ONE_MINUS_CONSTANT_COLOR,[rd]:s.CONSTANT_ALPHA,[ad]:s.ONE_MINUS_CONSTANT_ALPHA};function ce(w,U,Y,j,ae,re,Te,ee,Re,Ae){if(w===Xi){p===!0&&(Le(s.BLEND),p=!1);return}if(p===!1&&(de(s.BLEND),p=!0),w!==Vh){if(w!==m||Ae!==C){if((b!==qi||A!==qi)&&(s.blendEquation(s.FUNC_ADD),b=qi,A=qi),Ae)switch(w){case Us:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case dc:s.blendFunc(s.ONE,s.ONE);break;case fc:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case pc:s.blendFuncSeparate(s.DST_COLOR,s.ONE_MINUS_SRC_ALPHA,s.ZERO,s.ONE);break;default:He("WebGLState: Invalid blending: ",w);break}else switch(w){case Us:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case dc:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE,s.ONE,s.ONE);break;case fc:He("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case pc:He("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:He("WebGLState: Invalid blending: ",w);break}E=null,S=null,M=null,_=null,T.set(0,0,0),D=0,m=w,C=Ae}return}ae=ae||U,re=re||Y,Te=Te||j,(U!==b||ae!==A)&&(s.blendEquationSeparate(te[U],te[ae]),b=U,A=ae),(Y!==E||j!==S||re!==M||Te!==_)&&(s.blendFuncSeparate(pe[Y],pe[j],pe[re],pe[Te]),E=Y,S=j,M=re,_=Te),(ee.equals(T)===!1||Re!==D)&&(s.blendColor(ee.r,ee.g,ee.b,Re),T.copy(ee),D=Re),m=w,C=!1}function we(w,U){w.side===xn?Le(s.CULL_FACE):de(s.CULL_FACE);let Y=w.side===jt;U&&(Y=!Y),ge(Y),w.blending===Us&&w.transparent===!1?ce(Xi):ce(w.blending,w.blendEquation,w.blendSrc,w.blendDst,w.blendEquationAlpha,w.blendSrcAlpha,w.blendDstAlpha,w.blendColor,w.blendAlpha,w.premultipliedAlpha),a.setFunc(w.depthFunc),a.setTest(w.depthTest),a.setMask(w.depthWrite),r.setMask(w.colorWrite);let j=w.stencilWrite;o.setTest(j),j&&(o.setMask(w.stencilWriteMask),o.setFunc(w.stencilFunc,w.stencilRef,w.stencilFuncMask),o.setOp(w.stencilFail,w.stencilZFail,w.stencilZPass)),Ze(w.polygonOffset,w.polygonOffsetFactor,w.polygonOffsetUnits),w.alphaToCoverage===!0?de(s.SAMPLE_ALPHA_TO_COVERAGE):Le(s.SAMPLE_ALPHA_TO_COVERAGE)}function ge(w){F!==w&&(w?s.frontFace(s.CW):s.frontFace(s.CCW),F=w)}function Ve(w){w!==kh?(de(s.CULL_FACE),w!==k&&(w===hc?s.cullFace(s.BACK):w===Gh?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):Le(s.CULL_FACE),k=w}function Ce(w){w!==P&&(G&&s.lineWidth(w),P=w)}function Ze(w,U,Y){w?(de(s.POLYGON_OFFSET_FILL),(B!==U||W!==Y)&&(B=U,W=Y,a.getReversed()&&(U=-U,Y=-Y),s.polygonOffset(U,Y))):Le(s.POLYGON_OFFSET_FILL)}function Je(w){w?de(s.SCISSOR_TEST):Le(s.SCISSOR_TEST)}function et(w){w===void 0&&(w=s.TEXTURE0+Z-1),ie!==w&&(s.activeTexture(w),ie=w)}function I(w,U,Y){Y===void 0&&(ie===null?Y=s.TEXTURE0+Z-1:Y=ie);let j=me[Y];j===void 0&&(j={type:void 0,texture:void 0},me[Y]=j),(j.type!==w||j.texture!==U)&&(ie!==Y&&(s.activeTexture(Y),ie=Y),s.bindTexture(w,U||Ue[w]),j.type=w,j.texture=U)}function St(){let w=me[ie];w!==void 0&&w.type!==void 0&&(s.bindTexture(w.type,null),w.type=void 0,w.texture=void 0)}function $e(){try{s.compressedTexImage2D(...arguments)}catch(w){He("WebGLState:",w)}}function ct(){try{s.compressedTexImage3D(...arguments)}catch(w){He("WebGLState:",w)}}function fe(){try{s.texSubImage2D(...arguments)}catch(w){He("WebGLState:",w)}}function vt(){try{s.texSubImage3D(...arguments)}catch(w){He("WebGLState:",w)}}function Be(){try{s.compressedTexSubImage2D(...arguments)}catch(w){He("WebGLState:",w)}}function Fe(){try{s.compressedTexSubImage3D(...arguments)}catch(w){He("WebGLState:",w)}}function R(){try{s.texStorage2D(...arguments)}catch(w){He("WebGLState:",w)}}function y(){try{s.texStorage3D(...arguments)}catch(w){He("WebGLState:",w)}}function O(){try{s.texImage2D(...arguments)}catch(w){He("WebGLState:",w)}}function se(){try{s.texImage3D(...arguments)}catch(w){He("WebGLState:",w)}}function Q(w){return h[w]!==void 0?h[w]:s.getParameter(w)}function ue(w,U){h[w]!==U&&(s.pixelStorei(w,U),h[w]=U)}function _e(w){K.equals(w)===!1&&(s.scissor(w.x,w.y,w.z,w.w),K.copy(w))}function J(w){ve.equals(w)===!1&&(s.viewport(w.x,w.y,w.z,w.w),ve.copy(w))}function $(w,U){let Y=c.get(U);Y===void 0&&(Y=new WeakMap,c.set(U,Y));let j=Y.get(w);j===void 0&&(j=s.getUniformBlockIndex(U,w.name),s.uniformBlockBinding(U,j,j),Y.set(w,j))}function he(w,U,Y){let ae=c.get(U).get(w);l[ae]!==Y&&(s.bindBufferBase(s.UNIFORM_BUFFER,ae,Y),l[ae]=Y)}function V(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),a.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),s.pixelStorei(s.PACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,!1),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,s.BROWSER_DEFAULT_WEBGL),s.pixelStorei(s.PACK_ROW_LENGTH,0),s.pixelStorei(s.PACK_SKIP_PIXELS,0),s.pixelStorei(s.PACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_ROW_LENGTH,0),s.pixelStorei(s.UNPACK_IMAGE_HEIGHT,0),s.pixelStorei(s.UNPACK_SKIP_PIXELS,0),s.pixelStorei(s.UNPACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_SKIP_IMAGES,0),u={},h={},ie=null,me={},d={},l={},f=new WeakMap,g=[],x=null,p=!1,m=null,b=null,E=null,S=null,A=null,M=null,_=null,T=new Ge(0,0,0),D=0,C=!1,F=null,k=null,P=null,B=null,W=null,K.set(0,0,s.canvas.width,s.canvas.height),ve.set(0,0,s.canvas.width,s.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:de,disable:Le,bindFramebuffer:pt,getBoundFramebuffer:Oe,drawBuffers:qe,useProgram:it,setBlending:ce,setMaterial:we,setFlipSided:ge,setCullFace:Ve,setLineWidth:Ce,setPolygonOffset:Ze,setScissorTest:Je,activeTexture:et,bindTexture:I,unbindTexture:St,compressedTexImage2D:$e,compressedTexImage3D:ct,texImage2D:O,texImage3D:se,pixelStorei:ue,getParameter:Q,updateUBOMapping:$,uniformBlockBinding:he,texStorage2D:R,texStorage3D:y,texSubImage2D:fe,texSubImage3D:vt,compressedTexSubImage2D:Be,compressedTexSubImage3D:Fe,scissor:_e,viewport:J,reset:V}}function kx(s,e,t,n,i,r,a){let o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new le,u=new WeakMap,h=new Set,d,f=new WeakMap,g=new Set,x=new FinalizationRegistry(R=>g.delete(R)),p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function m(R,y){return p?new OffscreenCanvas(R,y):ps("canvas")}function b(R,y,O){let se=1,Q=Fe(R);if((Q.width>O||Q.height>O)&&(se=O/Math.max(Q.width,Q.height)),se<1)if(typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&R instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&R instanceof ImageBitmap||typeof VideoFrame<"u"&&R instanceof VideoFrame){let ue=Math.floor(se*Q.width),_e=Math.floor(se*Q.height);d===void 0&&(d=m(ue,_e));let J=y?m(ue,_e):d;return J.width=ue,J.height=_e,J.getContext("2d").drawImage(R,0,0,ue,_e),De("WebGLRenderer: Texture has been resized from ("+Q.width+"x"+Q.height+") to ("+ue+"x"+_e+")."),J}else return"data"in R&&De("WebGLRenderer: Image in DataTexture is too big ("+Q.width+"x"+Q.height+")."),R;return R}function E(R){return R.type===Qt&&(e.has("OES_texture_float_linear")===!1||e.has("EXT_color_buffer_float")===!1)?!1:R.generateMipmaps}function S(R){s.generateMipmap(R)}function A(R){return R.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:R.isWebGL3DRenderTarget?s.TEXTURE_3D:R.isWebGLArrayRenderTarget||R.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function M(R,y,O,se,Q,ue=!1){if(R!==null){if(s[R]!==void 0)return s[R];De("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+R+"'")}let _e;se&&(_e=e.get("EXT_texture_norm16"),_e||De("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let J=y;if(y===s.RED&&(O===s.FLOAT&&(J=s.R32F),O===s.HALF_FLOAT&&(J=s.R16F),O===s.UNSIGNED_BYTE&&(J=s.R8),O===s.UNSIGNED_SHORT&&_e&&(J=_e.R16_EXT),O===s.SHORT&&_e&&(J=_e.R16_SNORM_EXT)),y===s.RED_INTEGER&&(O===s.UNSIGNED_BYTE&&(J=s.R8UI),O===s.UNSIGNED_SHORT&&(J=s.R16UI),O===s.UNSIGNED_INT&&(J=s.R32UI),O===s.BYTE&&(J=s.R8I),O===s.SHORT&&(J=s.R16I),O===s.INT&&(J=s.R32I)),y===s.RG&&(O===s.FLOAT&&(J=s.RG32F),O===s.HALF_FLOAT&&(J=s.RG16F),O===s.UNSIGNED_BYTE&&(J=s.RG8),O===s.UNSIGNED_SHORT&&_e&&(J=_e.RG16_EXT),O===s.SHORT&&_e&&(J=_e.RG16_SNORM_EXT)),y===s.RG_INTEGER&&(O===s.UNSIGNED_BYTE&&(J=s.RG8UI),O===s.UNSIGNED_SHORT&&(J=s.RG16UI),O===s.UNSIGNED_INT&&(J=s.RG32UI),O===s.BYTE&&(J=s.RG8I),O===s.SHORT&&(J=s.RG16I),O===s.INT&&(J=s.RG32I)),y===s.RGB_INTEGER&&(O===s.UNSIGNED_BYTE&&(J=s.RGB8UI),O===s.UNSIGNED_SHORT&&(J=s.RGB16UI),O===s.UNSIGNED_INT&&(J=s.RGB32UI),O===s.BYTE&&(J=s.RGB8I),O===s.SHORT&&(J=s.RGB16I),O===s.INT&&(J=s.RGB32I)),y===s.RGBA_INTEGER&&(O===s.UNSIGNED_BYTE&&(J=s.RGBA8UI),O===s.UNSIGNED_SHORT&&(J=s.RGBA16UI),O===s.UNSIGNED_INT&&(J=s.RGBA32UI),O===s.BYTE&&(J=s.RGBA8I),O===s.SHORT&&(J=s.RGBA16I),O===s.INT&&(J=s.RGBA32I)),y===s.RGB&&(O===s.UNSIGNED_SHORT&&_e&&(J=_e.RGB16_EXT),O===s.SHORT&&_e&&(J=_e.RGB16_SNORM_EXT),O===s.UNSIGNED_INT_5_9_9_9_REV&&(J=s.RGB9_E5),O===s.UNSIGNED_INT_10F_11F_11F_REV&&(J=s.R11F_G11F_B10F)),y===s.RGBA){let $=ue?cr:tt.getTransfer(Q);O===s.FLOAT&&(J=s.RGBA32F),O===s.HALF_FLOAT&&(J=s.RGBA16F),O===s.UNSIGNED_BYTE&&(J=$===dt?s.SRGB8_ALPHA8:s.RGBA8),O===s.UNSIGNED_SHORT&&_e&&(J=_e.RGBA16_EXT),O===s.SHORT&&_e&&(J=_e.RGBA16_SNORM_EXT),O===s.UNSIGNED_SHORT_4_4_4_4&&(J=s.RGBA4),O===s.UNSIGNED_SHORT_5_5_5_1&&(J=s.RGB5_A1)}return(J===s.R16F||J===s.R32F||J===s.RG16F||J===s.RG32F||J===s.RGBA16F||J===s.RGBA32F)&&e.get("EXT_color_buffer_float"),J}function _(R,y){let O;return R?y===null||y===In||y===Yi?O=s.DEPTH24_STENCIL8:y===Qt?O=s.DEPTH32F_STENCIL8:y===Os&&(O=s.DEPTH24_STENCIL8,De("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):y===null||y===In||y===Yi?O=s.DEPTH_COMPONENT24:y===Qt?O=s.DEPTH_COMPONENT32F:y===Os&&(O=s.DEPTH_COMPONENT16),O}function T(R,y){return E(R)===!0||R.isFramebufferTexture&&R.minFilter!==yt&&R.minFilter!==Dt?Math.log2(Math.max(y.width,y.height))+1:R.mipmaps.length>0?R.mipmaps.length:R.isCompressedTexture&&Array.isArray(R.image)?y.mipmaps.length:1}function D(R){let y=new WeakRef(R);n.get(R).__ref=y,g.add(y),x.register(R,y,y)}function C(R){let y=n.get(R).__ref;y!==void 0&&(g.delete(y),x.unregister(y))}function F(R){P(R.target)}function k(R){B(R.target)}function P(R){R.removeEventListener("dispose",F),C(R),Z(R),R.isVideoTexture&&u.delete(R),R.isHTMLTexture&&h.delete(R)}function B(R){R.removeEventListener("dispose",k),C(R),ne(R)}function W(){for(let R of g){let y=R.deref();y!==void 0&&(y.isRenderTarget===!0?B(y):P(y))}g.clear(),h.clear()}function Z(R){let y=n.get(R);if(y.__webglInit===void 0)return;let O=R.source,se=f.get(O);if(se){let Q=se[y.__cacheKey];Q.usedTimes--,Q.usedTimes===0&&G(R),Object.keys(se).length===0&&f.delete(O)}n.remove(R)}function G(R){let y=n.get(R);s.deleteTexture(y.__webglTexture);let O=R.source,se=f.get(O);delete se[y.__cacheKey],a.memory.textures--}function ne(R){let y=n.get(R);y.__depthDisposeCallback&&y.__depthDisposeCallback();let O=R.depthTexture;if(O&&O.renderTarget===R&&P(O),R.isWebGLCubeRenderTarget)for(let Q=0;Q<6;Q++){if(Array.isArray(y.__webglFramebuffer[Q]))for(let ue=0;ue<y.__webglFramebuffer[Q].length;ue++)s.deleteFramebuffer(y.__webglFramebuffer[Q][ue]);else s.deleteFramebuffer(y.__webglFramebuffer[Q]);y.__webglDepthbuffer&&s.deleteRenderbuffer(y.__webglDepthbuffer[Q])}else{if(Array.isArray(y.__webglFramebuffer))for(let Q=0;Q<y.__webglFramebuffer.length;Q++)s.deleteFramebuffer(y.__webglFramebuffer[Q]);else s.deleteFramebuffer(y.__webglFramebuffer);if(y.__webglDepthbuffer&&s.deleteRenderbuffer(y.__webglDepthbuffer),y.__webglMultisampledFramebuffer&&s.deleteFramebuffer(y.__webglMultisampledFramebuffer),y.__webglColorRenderbuffer)for(let Q=0;Q<y.__webglColorRenderbuffer.length;Q++)y.__webglColorRenderbuffer[Q]&&s.deleteRenderbuffer(y.__webglColorRenderbuffer[Q]);y.__webglDepthRenderbuffer&&s.deleteRenderbuffer(y.__webglDepthRenderbuffer)}let se=R.textures;for(let Q=0,ue=se.length;Q<ue;Q++){let _e=n.get(se[Q]);_e.__webglTexture&&(s.deleteTexture(_e.__webglTexture),a.memory.textures--),n.remove(se[Q])}n.remove(R)}let X=0;function ie(){X=0}function me(){return X}function be(R){X=R}function Xe(){let R=X;return R>=i.maxTextures&&De("WebGLTextures: Trying to use "+(R+1)+" texture units while this GPU supports only "+i.maxTextures),X+=1,R}function K(R){let y=[];return y.push(R.wrapS),y.push(R.wrapT),y.push(R.wrapR||0),y.push(R.magFilter),y.push(R.minFilter),y.push(R.anisotropy),y.push(R.internalFormat),y.push(R.format),y.push(R.type),y.push(R.generateMipmaps),y.push(R.mipmapsAutoUpdate),y.push(R.premultiplyAlpha),y.push(R.flipY),y.push(R.unpackAlignment),y.push(R.colorSpace),y.join()}function ve(R,y){let O=n.get(R);if(R.isVideoTexture&&vt(R),R.isRenderTargetTexture===!1&&R.isExternalTexture!==!0&&R.version>0&&O.__version!==R.version){let se=R.image;if(se===null)De("WebGLRenderer: Texture marked for update but no image data found.");else if(se.complete===!1)De("WebGLRenderer: Texture marked for update but image is incomplete");else{ce(O,R,y);return}}else R.isExternalTexture&&(O.__webglTexture=R.sourceTexture?R.sourceTexture:null);t.bindTexture(s.TEXTURE_2D,O.__webglTexture,s.TEXTURE0+y)}function Ee(R,y){let O=n.get(R);if(R.isRenderTargetTexture===!1&&R.version>0&&O.__version!==R.version){ce(O,R,y);return}else R.isExternalTexture&&(O.__webglTexture=R.sourceTexture?R.sourceTexture:null);t.bindTexture(s.TEXTURE_2D_ARRAY,O.__webglTexture,s.TEXTURE0+y)}function Ue(R,y){let O=n.get(R);if(R.isRenderTargetTexture===!1&&R.version>0&&O.__version!==R.version){ce(O,R,y);return}t.bindTexture(s.TEXTURE_3D,O.__webglTexture,s.TEXTURE0+y)}function de(R,y){let O=n.get(R);if(R.version>0&&O.__version!==R.version){we(O,R,y);return}t.bindTexture(s.TEXTURE_CUBE_MAP,O.__webglTexture,s.TEXTURE0+y)}let Le={[Bn]:s.REPEAT,[fn]:s.CLAMP_TO_EDGE,[ds]:s.MIRRORED_REPEAT},pt={[yt]:s.NEAREST,[Fs]:s.NEAREST_MIPMAP_NEAREST,[Kr]:s.NEAREST_MIPMAP_LINEAR,[Dt]:s.LINEAR,[yo]:s.LINEAR_MIPMAP_NEAREST,[qn]:s.LINEAR_MIPMAP_LINEAR},Oe={[pd]:s.NEVER,[Uc]:s.ALWAYS,[md]:s.LESS,[Nc]:s.LEQUAL,[gd]:s.EQUAL,[Dc]:s.GEQUAL,[_d]:s.GREATER,[xd]:s.NOTEQUAL};function qe(R,y){let O=y.magFilter,se=y.minFilter;if(y.type===Qt&&y.format!==zn&&y.format!==Yn&&e.has("OES_texture_float_linear")===!1&&((O!==yt||se!==yt&&se!==Fs)&&mn("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),O=yt,se=se!==yt&&se!==Dt&&y.mipmaps.length>0?Fs:yt),s.texParameteri(R,s.TEXTURE_WRAP_S,Le[y.wrapS]),s.texParameteri(R,s.TEXTURE_WRAP_T,Le[y.wrapT]),(R===s.TEXTURE_3D||R===s.TEXTURE_2D_ARRAY)&&s.texParameteri(R,s.TEXTURE_WRAP_R,Le[y.wrapR]),s.texParameteri(R,s.TEXTURE_MAG_FILTER,pt[O]),s.texParameteri(R,s.TEXTURE_MIN_FILTER,pt[se]),y.compareFunction&&(s.texParameteri(R,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(R,s.TEXTURE_COMPARE_FUNC,Oe[y.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(y.magFilter===yt||y.minFilter!==Kr&&y.minFilter!==qn||y.type===Qt&&e.has("OES_texture_float_linear")===!1)return;if(y.anisotropy>1||n.get(y).__currentAnisotropy){let Q=e.get("EXT_texture_filter_anisotropic");s.texParameterf(R,Q.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(y.anisotropy,i.getMaxAnisotropy())),n.get(y).__currentAnisotropy=y.anisotropy}}}function it(R,y){let O=!1;R.__webglInit===void 0&&(R.__webglInit=!0,y.addEventListener("dispose",F),D(y));let se=y.source,Q=f.get(se);Q===void 0&&(Q={},f.set(se,Q));let ue=K(y);if(ue!==R.__cacheKey){Q[ue]===void 0&&(Q[ue]={texture:s.createTexture(),usedTimes:0},a.memory.textures++,O=!0),Q[ue].usedTimes++;let _e=Q[R.__cacheKey];_e!==void 0&&(Q[R.__cacheKey].usedTimes--,_e.usedTimes===0&&G(y)),R.__cacheKey=ue,R.__webglTexture=Q[ue].texture}return O}function te(R,y,O){return Math.floor(Math.floor(R/O)/y)}function pe(R,y,O,se){let ue=R.updateRanges;if(ue.length===0)t.texSubImage2D(s.TEXTURE_2D,0,0,0,y.width,y.height,O,se,y.data);else{ue.sort((V,w)=>V.start-w.start);let _e=0;for(let V=1;V<ue.length;V++){let w=ue[_e],U=ue[V],Y=w.start+w.count,j=te(U.start,y.width,4),ae=te(w.start,y.width,4);U.start<=Y+1&&j===ae&&te(U.start+U.count-1,y.width,4)===j?w.count=Math.max(w.count,U.start+U.count-w.start):(++_e,ue[_e]=U)}ue.length=_e+1;let J=t.getParameter(s.UNPACK_ROW_LENGTH),$=t.getParameter(s.UNPACK_SKIP_PIXELS),he=t.getParameter(s.UNPACK_SKIP_ROWS);t.pixelStorei(s.UNPACK_ROW_LENGTH,y.width);for(let V=0,w=ue.length;V<w;V++){let U=ue[V],Y=Math.floor(U.start/4),j=Math.ceil(U.count/4),ae=Y%y.width,re=Math.floor(Y/y.width),Te=j,ee=1;t.pixelStorei(s.UNPACK_SKIP_PIXELS,ae),t.pixelStorei(s.UNPACK_SKIP_ROWS,re),t.texSubImage2D(s.TEXTURE_2D,0,ae,re,Te,ee,O,se,y.data)}R.clearUpdateRanges(),t.pixelStorei(s.UNPACK_ROW_LENGTH,J),t.pixelStorei(s.UNPACK_SKIP_PIXELS,$),t.pixelStorei(s.UNPACK_SKIP_ROWS,he)}}function ce(R,y,O){let se=s.TEXTURE_2D;(y.isDataArrayTexture||y.isCompressedArrayTexture)&&(se=s.TEXTURE_2D_ARRAY),y.isData3DTexture&&(se=s.TEXTURE_3D);let Q=it(R,y),ue=y.source;t.bindTexture(se,R.__webglTexture,s.TEXTURE0+O);let _e=n.get(ue);if(ue.version!==_e.__version||Q===!0){if(t.activeTexture(s.TEXTURE0+O),(typeof ImageBitmap<"u"&&y.image instanceof ImageBitmap)===!1){let ee=tt.getPrimaries(tt.workingColorSpace),Re=y.colorSpace===pi?null:tt.getPrimaries(y.colorSpace),Ae=y.colorSpace===pi||ee===Re?s.NONE:s.BROWSER_DEFAULT_WEBGL;t.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,y.flipY),t.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,y.premultiplyAlpha),t.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ae)}t.pixelStorei(s.UNPACK_ALIGNMENT,y.unpackAlignment);let $=b(y.image,!1,i.maxTextureSize);$=Be(y,$);let he=r.convert(y.format,y.colorSpace),V=r.convert(y.type),w=M(y.internalFormat,he,V,y.normalized,y.colorSpace,y.isVideoTexture);qe(se,y);let U,Y=y.mipmaps,j=y.isVideoTexture!==!0,ae=_e.__version===void 0||Q===!0,re=ue.dataReady,Te=T(y,$);if(y.isDepthTexture)w=_(y.format===Yn,y.type),ae&&(j?t.texStorage2D(s.TEXTURE_2D,1,w,$.width,$.height):t.texImage2D(s.TEXTURE_2D,0,w,$.width,$.height,0,he,V,null));else if(y.isDataTexture)if(Y.length>0){j&&ae&&t.texStorage2D(s.TEXTURE_2D,Te,w,Y[0].width,Y[0].height);for(let ee=0,Re=Y.length;ee<Re;ee++)U=Y[ee],j?re&&t.texSubImage2D(s.TEXTURE_2D,ee,0,0,U.width,U.height,he,V,U.data):t.texImage2D(s.TEXTURE_2D,ee,w,U.width,U.height,0,he,V,U.data);y.generateMipmaps=!1}else j?(ae&&t.texStorage2D(s.TEXTURE_2D,Te,w,$.width,$.height),re&&pe(y,$,he,V)):t.texImage2D(s.TEXTURE_2D,0,w,$.width,$.height,0,he,V,$.data);else if(y.isCompressedTexture)if(y.isCompressedArrayTexture){j&&ae&&t.texStorage3D(s.TEXTURE_2D_ARRAY,Te,w,Y[0].width,Y[0].height,$.depth);for(let ee=0,Re=Y.length;ee<Re;ee++)if(U=Y[ee],y.format!==yn)if(he!==null)if(j){if(re)if(y.layerUpdates.size>0){let Ae=Xc(U.width,U.height,y.format,y.type);for(let oe of y.layerUpdates){let ze=U.data.subarray(oe*Ae/U.data.BYTES_PER_ELEMENT,(oe+1)*Ae/U.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,ee,0,0,oe,U.width,U.height,1,he,ze)}}else t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,ee,0,0,0,U.width,U.height,$.depth,he,U.data)}else t.compressedTexImage3D(s.TEXTURE_2D_ARRAY,ee,w,U.width,U.height,$.depth,0,U.data,0,0);else De("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else j?re&&t.texSubImage3D(s.TEXTURE_2D_ARRAY,ee,0,0,0,U.width,U.height,$.depth,he,V,U.data):t.texImage3D(s.TEXTURE_2D_ARRAY,ee,w,U.width,U.height,$.depth,0,he,V,U.data);y.layerUpdates.size>0&&y.clearLayerUpdates()}else{j&&ae&&t.texStorage2D(s.TEXTURE_2D,Te,w,Y[0].width,Y[0].height);for(let ee=0,Re=Y.length;ee<Re;ee++)U=Y[ee],y.format!==yn?he!==null?j?re&&t.compressedTexSubImage2D(s.TEXTURE_2D,ee,0,0,U.width,U.height,he,U.data):t.compressedTexImage2D(s.TEXTURE_2D,ee,w,U.width,U.height,0,U.data):De("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):j?re&&t.texSubImage2D(s.TEXTURE_2D,ee,0,0,U.width,U.height,he,V,U.data):t.texImage2D(s.TEXTURE_2D,ee,w,U.width,U.height,0,he,V,U.data)}else if(y.isDataArrayTexture)if(j){if(ae&&t.texStorage3D(s.TEXTURE_2D_ARRAY,Te,w,$.width,$.height,$.depth),re)if(y.layerUpdates.size>0){let ee=Xc($.width,$.height,y.format,y.type);for(let Re of y.layerUpdates){let Ae=$.data.subarray(Re*ee/$.data.BYTES_PER_ELEMENT,(Re+1)*ee/$.data.BYTES_PER_ELEMENT);t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,Re,$.width,$.height,1,he,V,Ae)}y.clearLayerUpdates()}else t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,$.width,$.height,$.depth,he,V,$.data)}else t.texImage3D(s.TEXTURE_2D_ARRAY,0,w,$.width,$.height,$.depth,0,he,V,$.data);else if(y.isData3DTexture)j?(ae&&t.texStorage3D(s.TEXTURE_3D,Te,w,$.width,$.height,$.depth),re&&t.texSubImage3D(s.TEXTURE_3D,0,0,0,0,$.width,$.height,$.depth,he,V,$.data)):t.texImage3D(s.TEXTURE_3D,0,w,$.width,$.height,$.depth,0,he,V,$.data);else if(y.isFramebufferTexture){if(ae)if(j)t.texStorage2D(s.TEXTURE_2D,Te,w,$.width,$.height);else{let ee=$.width,Re=$.height;for(let Ae=0;Ae<Te;Ae++)t.texImage2D(s.TEXTURE_2D,Ae,w,ee,Re,0,he,V,null),ee>>=1,Re>>=1}}else if(y.isHTMLTexture){if(typeof s.texElementSubImage2D=="function"){let ee=s.canvas;if(ee.getAttribute("content")!=="drawable"&&ee.setAttribute("content","drawable"),$.hasAttribute("drawable")||$.setAttribute("drawable",""),$.parentNode!==ee){ee.appendChild($),h.add(y),ee.onpaint=ze=>{let _t=ze.changedElements;for(let an of h)_t.includes(an.image)&&(an.needsUpdate=!0)},ee.requestPaint();return}let Re;try{Re=ee.getElementImageDefaultSize($)}catch(ze){if(ze.name!=="InvalidStateError")throw ze;ee.requestPaint();return}let Ae=Math.ceil(Re.width),oe=Math.ceil(Re.height);if(Ae===0||oe===0)return;(ae||R.__width!==Ae||R.__height!==oe)&&(t.texImage2D(s.TEXTURE_2D,0,s.RGBA8,Ae,oe,0,s.RGBA,s.UNSIGNED_BYTE,null),R.__width=Ae,R.__height=oe),s.texElementSubImage2D(s.TEXTURE_2D,0,0,0,$,{width:Ae,height:oe}),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE)}}else if(Y.length>0){if(j&&ae){let ee=Fe(Y[0]);t.texStorage2D(s.TEXTURE_2D,Te,w,ee.width,ee.height)}for(let ee=0,Re=Y.length;ee<Re;ee++)U=Y[ee],j?re&&t.texSubImage2D(s.TEXTURE_2D,ee,0,0,he,V,U):t.texImage2D(s.TEXTURE_2D,ee,w,he,V,U);y.generateMipmaps=!1}else if(j){if(ae){let ee=Fe($);t.texStorage2D(s.TEXTURE_2D,Te,w,ee.width,ee.height)}re&&t.texSubImage2D(s.TEXTURE_2D,0,0,0,he,V,$)}else t.texImage2D(s.TEXTURE_2D,0,w,he,V,$);E(y)&&y.mipmapsAutoUpdate===!0&&S(se),_e.__version=ue.version,y.onUpdate&&y.onUpdate(y)}R.__version=y.version}function we(R,y,O){if(y.image.length!==6)return;let se=it(R,y),Q=y.source;t.bindTexture(s.TEXTURE_CUBE_MAP,R.__webglTexture,s.TEXTURE0+O);let ue=n.get(Q);if(Q.version!==ue.__version||se===!0){t.activeTexture(s.TEXTURE0+O);let _e=tt.getPrimaries(tt.workingColorSpace),J=y.colorSpace===pi?null:tt.getPrimaries(y.colorSpace),$=y.colorSpace===pi||_e===J?s.NONE:s.BROWSER_DEFAULT_WEBGL;t.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,y.flipY),t.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,y.premultiplyAlpha),t.pixelStorei(s.UNPACK_ALIGNMENT,y.unpackAlignment),t.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,$);let he=y.isCompressedTexture||y.image[0].isCompressedTexture,V=y.image[0]&&y.image[0].isDataTexture,w=[];for(let oe=0;oe<6;oe++)!he&&!V?w[oe]=b(y.image[oe],!0,i.maxCubemapSize):w[oe]=V?y.image[oe].image:y.image[oe],w[oe]=Be(y,w[oe]);let U=w[0],Y=r.convert(y.format,y.colorSpace),j=r.convert(y.type),ae=M(y.internalFormat,Y,j,y.normalized,y.colorSpace),re=y.isVideoTexture!==!0,Te=ue.__version===void 0||se===!0,ee=Q.dataReady,Re=T(y,U);qe(s.TEXTURE_CUBE_MAP,y);let Ae;if(y.isDepthTexture){if(ae=_(y.format===Yn,y.type),Te)if(re)t.texStorage2D(s.TEXTURE_CUBE_MAP,1,ae,U.width,U.height);else for(let oe=0;oe<6;oe++)t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,0,ae,U.width,U.height,0,Y,j,null)}else if(he){re&&Te&&t.texStorage2D(s.TEXTURE_CUBE_MAP,Re,ae,U.width,U.height);for(let oe=0;oe<6;oe++){Ae=w[oe].mipmaps;for(let ze=0;ze<Ae.length;ze++){let _t=Ae[ze];y.format!==yn?Y!==null?re?ee&&t.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze,0,0,_t.width,_t.height,Y,_t.data):t.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze,ae,_t.width,_t.height,0,_t.data):De("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):re?ee&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze,0,0,_t.width,_t.height,Y,j,_t.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze,ae,_t.width,_t.height,0,Y,j,_t.data)}}}else{if(Ae=y.mipmaps,re&&Te){Ae.length>0&&Re++;let oe=Fe(w[0]);t.texStorage2D(s.TEXTURE_CUBE_MAP,Re,ae,oe.width,oe.height)}for(let oe=0;oe<6;oe++)if(V){re?ee&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,0,0,0,w[oe].width,w[oe].height,Y,j,w[oe].data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,0,ae,w[oe].width,w[oe].height,0,Y,j,w[oe].data);for(let ze=0;ze<Ae.length;ze++){let an=Ae[ze].image[oe].image;re?ee&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze+1,0,0,an.width,an.height,Y,j,an.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze+1,ae,an.width,an.height,0,Y,j,an.data)}}else{re?ee&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,0,0,0,Y,j,w[oe]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,0,ae,Y,j,w[oe]);for(let ze=0;ze<Ae.length;ze++){let _t=Ae[ze];re?ee&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze+1,0,0,Y,j,_t.image[oe]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+oe,ze+1,ae,Y,j,_t.image[oe])}}}E(y)&&y.mipmapsAutoUpdate===!0&&S(s.TEXTURE_CUBE_MAP),ue.__version=Q.version,y.onUpdate&&y.onUpdate(y)}R.__version=y.version}function ge(R,y,O,se,Q,ue){let _e=r.convert(O.format,O.colorSpace),J=r.convert(O.type),$=M(O.internalFormat,_e,J,O.normalized,O.colorSpace),he=n.get(y),V=n.get(O);if(V.__renderTarget=y,!he.__hasExternalTextures){let w=Math.max(1,y.width>>ue),U=Math.max(1,y.height>>ue);Q===s.TEXTURE_3D||Q===s.TEXTURE_2D_ARRAY?t.texImage3D(Q,ue,$,w,U,y.depth,0,_e,J,null):t.texImage2D(Q,ue,$,w,U,0,_e,J,null)}t.bindFramebuffer(s.FRAMEBUFFER,R),fe(y)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,se,Q,V.__webglTexture,0,ct(y)):(Q===s.TEXTURE_2D||Q>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&Q<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,se,Q,V.__webglTexture,ue),t.bindFramebuffer(s.FRAMEBUFFER,null)}function Ve(R,y,O){if(s.bindRenderbuffer(s.RENDERBUFFER,R),y.depthBuffer){let se=y.depthTexture,Q=se&&se.isDepthTexture?se.type:null,ue=_(y.stencilBuffer,Q),_e=y.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;fe(y)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,ct(y),ue,y.width,y.height):O?s.renderbufferStorageMultisample(s.RENDERBUFFER,ct(y),ue,y.width,y.height):s.renderbufferStorage(s.RENDERBUFFER,ue,y.width,y.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,_e,s.RENDERBUFFER,R)}else{let se=y.textures;for(let Q=0;Q<se.length;Q++){let ue=se[Q],_e=r.convert(ue.format,ue.colorSpace),J=r.convert(ue.type),$=M(ue.internalFormat,_e,J,ue.normalized,ue.colorSpace);fe(y)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,ct(y),$,y.width,y.height):O?s.renderbufferStorageMultisample(s.RENDERBUFFER,ct(y),$,y.width,y.height):s.renderbufferStorage(s.RENDERBUFFER,$,y.width,y.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function Ce(R,y,O){let se=y.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(s.FRAMEBUFFER,R),!(y.depthTexture&&y.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let Q=n.get(y.depthTexture);Q.__renderTarget=y;let ue=se?y.depthTexture.image[0]:y.depthTexture.image;(!Q.__webglTexture||ue.width!==y.width||ue.height!==y.height)&&(ue.width=y.width,ue.height=y.height,y.depthTexture.needsUpdate=!0),se?de(y.depthTexture,0):ve(y.depthTexture,0);let _e=Q.__webglTexture,J=ct(y),$=se?s.TEXTURE_CUBE_MAP_POSITIVE_X+O:s.TEXTURE_2D,he=y.depthTexture.format===Yn?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;if(y.depthTexture.format===zn)fe(y)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,he,$,_e,0,J):s.framebufferTexture2D(s.FRAMEBUFFER,he,$,_e,0);else if(y.depthTexture.format===Yn)fe(y)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,he,$,_e,0,J):s.framebufferTexture2D(s.FRAMEBUFFER,he,$,_e,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Ze(R){let y=n.get(R),O=R.isWebGLCubeRenderTarget===!0;if(y.__boundDepthTexture!==R.depthTexture){let se=R.depthTexture;if(y.__depthDisposeCallback&&y.__depthDisposeCallback(),se){let Q=()=>{delete y.__boundDepthTexture,delete y.__depthDisposeCallback,se.removeEventListener("dispose",Q)};se.addEventListener("dispose",Q),y.__depthDisposeCallback=Q}y.__boundDepthTexture=se}if(R.depthTexture&&!y.__autoAllocateDepthBuffer)if(O)for(let se=0;se<6;se++)Ce(y.__webglFramebuffer[se],R,se);else R.texture.mipmaps.length>0?Ce(y.__webglFramebuffer[0],R,0):Ce(y.__webglFramebuffer,R,0);else if(O){y.__webglDepthbuffer=[];for(let se=0;se<6;se++)if(t.bindFramebuffer(s.FRAMEBUFFER,y.__webglFramebuffer[se]),y.__webglDepthbuffer[se]===void 0)y.__webglDepthbuffer[se]=s.createRenderbuffer(),Ve(y.__webglDepthbuffer[se],R,!1);else{let Q=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,ue=y.__webglDepthbuffer[se];s.bindRenderbuffer(s.RENDERBUFFER,ue),s.framebufferRenderbuffer(s.FRAMEBUFFER,Q,s.RENDERBUFFER,ue)}}else if(R.texture.mipmaps.length>0?t.bindFramebuffer(s.FRAMEBUFFER,y.__webglFramebuffer[0]):t.bindFramebuffer(s.FRAMEBUFFER,y.__webglFramebuffer),y.__webglDepthbuffer===void 0)y.__webglDepthbuffer=s.createRenderbuffer(),Ve(y.__webglDepthbuffer,R,!1);else{let Q=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,ue=y.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,ue),s.framebufferRenderbuffer(s.FRAMEBUFFER,Q,s.RENDERBUFFER,ue)}t.bindFramebuffer(s.FRAMEBUFFER,null)}function Je(R,y,O){let se=n.get(R);y!==void 0&&ge(se.__webglFramebuffer,R,R.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),O!==void 0&&Ze(R)}function et(R){let y=R.texture,O=n.get(R),se=n.get(y);R.addEventListener("dispose",k),D(R);let Q=R.textures,ue=R.isWebGLCubeRenderTarget===!0,_e=Q.length>1;if(_e||(se.__webglTexture===void 0&&(se.__webglTexture=s.createTexture()),se.__version=y.version,a.memory.textures++),ue){O.__webglFramebuffer=[];for(let J=0;J<6;J++)if(y.mipmaps.length>0){O.__webglFramebuffer[J]=[];for(let $=0;$<y.mipmaps.length;$++)O.__webglFramebuffer[J][$]=s.createFramebuffer()}else O.__webglFramebuffer[J]=s.createFramebuffer()}else{if(y.mipmaps.length>0){O.__webglFramebuffer=[];for(let J=0;J<y.mipmaps.length;J++)O.__webglFramebuffer[J]=s.createFramebuffer()}else O.__webglFramebuffer=s.createFramebuffer();if(_e)for(let J=0,$=Q.length;J<$;J++){let he=n.get(Q[J]);he.__webglTexture===void 0&&(he.__webglTexture=s.createTexture(),a.memory.textures++)}if(R.samples>0&&fe(R)===!1){O.__webglMultisampledFramebuffer=s.createFramebuffer(),O.__webglColorRenderbuffer=[],t.bindFramebuffer(s.FRAMEBUFFER,O.__webglMultisampledFramebuffer);for(let J=0;J<Q.length;J++){let $=Q[J];O.__webglColorRenderbuffer[J]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,O.__webglColorRenderbuffer[J]);let he=r.convert($.format,$.colorSpace),V=r.convert($.type),w=M($.internalFormat,he,V,$.normalized,$.colorSpace,R.isXRRenderTarget===!0),U=ct(R);s.renderbufferStorageMultisample(s.RENDERBUFFER,U,w,R.width,R.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+J,s.RENDERBUFFER,O.__webglColorRenderbuffer[J])}s.bindRenderbuffer(s.RENDERBUFFER,null),R.depthBuffer&&(O.__webglDepthRenderbuffer=s.createRenderbuffer(),Ve(O.__webglDepthRenderbuffer,R,!0)),t.bindFramebuffer(s.FRAMEBUFFER,null)}}if(ue){t.bindTexture(s.TEXTURE_CUBE_MAP,se.__webglTexture),qe(s.TEXTURE_CUBE_MAP,y);for(let J=0;J<6;J++)if(y.mipmaps.length>0)for(let $=0;$<y.mipmaps.length;$++)ge(O.__webglFramebuffer[J][$],R,y,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+J,$);else ge(O.__webglFramebuffer[J],R,y,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+J,0);E(y)?S(s.TEXTURE_CUBE_MAP):y.mipmaps.length>0&&s.texParameteri(s.TEXTURE_CUBE_MAP,s.TEXTURE_MAX_LEVEL,y.mipmaps.length-1),t.unbindTexture()}else if(_e){for(let J=0,$=Q.length;J<$;J++){let he=Q[J],V=n.get(he),w=s.TEXTURE_2D;(R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&(w=R.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),t.bindTexture(w,V.__webglTexture),qe(w,he),ge(O.__webglFramebuffer,R,he,s.COLOR_ATTACHMENT0+J,w,0),E(he)&&S(w)}t.unbindTexture()}else{let J=s.TEXTURE_2D;if((R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&(J=R.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),t.bindTexture(J,se.__webglTexture),qe(J,y),y.mipmaps.length>0)for(let $=0;$<y.mipmaps.length;$++)ge(O.__webglFramebuffer[$],R,y,s.COLOR_ATTACHMENT0,J,$);else ge(O.__webglFramebuffer,R,y,s.COLOR_ATTACHMENT0,J,0);E(y)?S(J):y.mipmaps.length>0&&s.texParameteri(J,s.TEXTURE_MAX_LEVEL,y.mipmaps.length-1),t.unbindTexture()}R.depthBuffer&&Ze(R)}function I(R){let y=R.textures;for(let O=0,se=y.length;O<se;O++){let Q=y[O];if(E(Q)&&Q.mipmapsAutoUpdate===!0){let ue=A(R),_e=n.get(Q).__webglTexture;t.bindTexture(ue,_e),S(ue),t.unbindTexture()}}}let St=[];function $e(R){if(R.samples>0){if(fe(R)===!1){let y=R.textures,O=R.width,se=R.height,Q=s.COLOR_BUFFER_BIT,ue=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,_e=n.get(R),J=y.length>1;if(J)for(let he=0;he<y.length;he++)t.bindFramebuffer(s.FRAMEBUFFER,_e.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+he,s.RENDERBUFFER,null),t.bindFramebuffer(s.FRAMEBUFFER,_e.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+he,s.TEXTURE_2D,null,0);t.bindFramebuffer(s.READ_FRAMEBUFFER,_e.__webglMultisampledFramebuffer),R.texture.mipmaps.length>0?t.bindFramebuffer(s.DRAW_FRAMEBUFFER,_e.__webglFramebuffer[0]):t.bindFramebuffer(s.DRAW_FRAMEBUFFER,_e.__webglFramebuffer);for(let he=0;he<y.length;he++){if(R.resolveDepthBuffer&&(R.depthBuffer&&(Q|=s.DEPTH_BUFFER_BIT),R.stencilBuffer&&R.resolveStencilBuffer&&(Q|=s.STENCIL_BUFFER_BIT)),J){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,_e.__webglColorRenderbuffer[he]);let V=n.get(y[he]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,V,0)}s.blitFramebuffer(0,0,O,se,0,0,O,se,Q,s.NEAREST),l===!0&&(St.length=0,St.push(s.COLOR_ATTACHMENT0+he),R.depthBuffer&&R.storeMultisampledDepthBuffer===!1&&St.push(ue),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,St))}if(t.bindFramebuffer(s.READ_FRAMEBUFFER,null),t.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),J)for(let he=0;he<y.length;he++){t.bindFramebuffer(s.FRAMEBUFFER,_e.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+he,s.RENDERBUFFER,_e.__webglColorRenderbuffer[he]);let V=n.get(y[he]).__webglTexture;t.bindFramebuffer(s.FRAMEBUFFER,_e.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+he,s.TEXTURE_2D,V,0)}t.bindFramebuffer(s.DRAW_FRAMEBUFFER,_e.__webglMultisampledFramebuffer)}else if(R.depthBuffer&&R.storeMultisampledDepthBuffer===!1&&l){let y=R.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[y])}}}function ct(R){return Math.min(i.maxSamples,R.samples)}function fe(R){let y=n.get(R);return R.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&y.__useRenderToTexture!==!1}function vt(R){let y=a.render.frame;u.get(R)!==y&&(u.set(R,y),R.update())}function Be(R,y){let O=R.colorSpace,se=R.format,Q=R.type;return R.isCompressedTexture===!0||R.isVideoTexture===!0||O!==Zt&&O!==pi&&(tt.getTransfer(O)===dt?(se!==yn||Q!==rn)&&De("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):He("WebGLTextures: Unsupported texture color space:",O)),y}function Fe(R){return typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement?(c.width=R.naturalWidth||R.width,c.height=R.naturalHeight||R.height):typeof VideoFrame<"u"&&R instanceof VideoFrame?(c.width=R.displayWidth,c.height=R.displayHeight):(c.width=R.width,c.height=R.height),c}this.allocateTextureUnit=Xe,this.resetTextureUnits=ie,this.getTextureUnits=me,this.setTextureUnits=be,this.setTexture2D=ve,this.setTexture2DArray=Ee,this.setTexture3D=Ue,this.setTextureCube=de,this.rebindTextures=Je,this.setupRenderTarget=et,this.updateRenderTargetMipmap=I,this.updateMultisampleRenderTarget=$e,this.setupDepthRenderbuffer=Ze,this.setupFrameBufferTexture=ge,this.useMultisampledRTT=fe,this.dispose=W}function Gx(s,e){function t(n,i=pi){let r,a=tt.getTransfer(i);if(n===rn)return s.UNSIGNED_BYTE;if(n===Mo)return s.UNSIGNED_SHORT_4_4_4_4;if(n===So)return s.UNSIGNED_SHORT_5_5_5_1;if(n===Rc)return s.UNSIGNED_INT_5_9_9_9_REV;if(n===Cc)return s.UNSIGNED_INT_10F_11F_11F_REV;if(n===wc)return s.BYTE;if(n===Ec)return s.SHORT;if(n===Os)return s.UNSIGNED_SHORT;if(n===vo)return s.INT;if(n===In)return s.UNSIGNED_INT;if(n===Qt)return s.FLOAT;if(n===Pn)return s.HALF_FLOAT;if(n===Ic)return s.ALPHA;if(n===Pc)return s.RGB;if(n===yn)return s.RGBA;if(n===zn)return s.DEPTH_COMPONENT;if(n===Yn)return s.DEPTH_STENCIL;if(n===bo)return s.RED;if(n===To)return s.RED_INTEGER;if(n===wi)return s.RG;if(n===Ao)return s.RG_INTEGER;if(n===wo)return s.RGBA_INTEGER;if(n===Zr||n===Jr||n===$r||n===jr)if(a===dt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Zr)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Jr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===$r)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===jr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Zr)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Jr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===$r)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===jr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===Eo||n===Ro||n===Co||n===Io)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===Eo)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===Ro)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Co)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Io)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Po||n===Lo||n===No||n===Do||n===Uo||n===Qr||n===Fo)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Po||n===Lo)return a===dt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===No)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===Do)return r.COMPRESSED_R11_EAC;if(n===Uo)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Qr)return r.COMPRESSED_RG11_EAC;if(n===Fo)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===Oo||n===Bo||n===zo||n===ko||n===Go||n===Ho||n===Vo||n===Wo||n===Xo||n===qo||n===Yo||n===Ko||n===Zo||n===Jo)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Oo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Bo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===zo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===ko)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===Go)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Ho)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===Vo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===Wo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Xo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===qo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Yo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===Ko)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===Zo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Jo)return a===dt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===$o||n===jo||n===Qo)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===$o)return a===dt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===jo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Qo)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===el||n===tl||n===ea||n===nl)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===el)return r.COMPRESSED_RED_RGTC1_EXT;if(n===tl)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===ea)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===nl)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Yi?s.UNSIGNED_INT_24_8:s[n]!==void 0?s[n]:null}return{convert:t}}var Hx=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Vx=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,tu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new br(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Gn({vertexShader:Hx,fragmentShader:Vx,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new zt(new Lr(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},nu=class extends kn{constructor(e,t){super();let n=this,i=null,r=1,a=null,o="local-floor",l=1,c=null,u=null,h=null,d=null,f=null,g=null,x=typeof XRWebGLBinding<"u",p=new tu,m={},b=t.getContextAttributes(),E=null,S=null,A=[],M=[],_=new le,T=null,D=null,C=new Nt;C.viewport=new lt;let F=new Nt;F.viewport=new lt;let k=[C,F],P=new xo,B=null,W=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(K){let ve=A[K];return ve===void 0&&(ve=new xs,A[K]=ve),ve.getTargetRaySpace()},this.getControllerGrip=function(K){let ve=A[K];return ve===void 0&&(ve=new xs,A[K]=ve),ve.getGripSpace()},this.getHand=function(K){let ve=A[K];return ve===void 0&&(ve=new xs,A[K]=ve),ve.getHandSpace()};function Z(K){let ve=M.indexOf(K.inputSource);if(ve===-1)return;let Ee=A[ve];Ee!==void 0&&(Ee.update(K.inputSource,K.frame,c||a),Ee.dispatchEvent({type:K.type,data:K.inputSource}))}function G(){i.removeEventListener("select",Z),i.removeEventListener("selectstart",Z),i.removeEventListener("selectend",Z),i.removeEventListener("squeeze",Z),i.removeEventListener("squeezestart",Z),i.removeEventListener("squeezeend",Z),i.removeEventListener("end",G),i.removeEventListener("inputsourceschange",ne);for(let K=0;K<A.length;K++){let ve=M[K];ve!==null&&(M[K]=null,A[K].disconnect(ve))}B=null,W=null,p.reset();for(let K in m)delete m[K];if(e.setRenderTarget(E),f=null,d=null,h=null,i=null,S=null,Xe.stop(),n.isPresenting=!1,e.setPixelRatio(T),e.setSize(_.width,_.height,!1),D!==null){let K=D.camera;K.fov=D.fov,K.zoom=D.zoom,K.updateProjectionMatrix(),D=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(K){r=K,n.isPresenting===!0&&De("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(K){o=K,n.isPresenting===!0&&De("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(K){c=K},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return h===null&&x&&(h=new XRWebGLBinding(i,t)),h},this.getFrame=function(){return g},this.getSession=function(){return i},this.setSession=async function(K){if(i=K,i!==null){if(E=e.getRenderTarget(),i.addEventListener("select",Z),i.addEventListener("selectstart",Z),i.addEventListener("selectend",Z),i.addEventListener("squeeze",Z),i.addEventListener("squeezestart",Z),i.addEventListener("squeezeend",Z),i.addEventListener("end",G),i.addEventListener("inputsourceschange",ne),b.xrCompatible!==!0&&await t.makeXRCompatible(),T=e.getPixelRatio(),e.getSize(_),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let Ee=null,Ue=null,de=null;b.depth&&(de=b.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,Ee=b.stencil?Yn:zn,Ue=b.stencil?Yi:In);let Le={colorFormat:t.RGBA8,depthFormat:de,scaleFactor:r};h=this.getBinding(),d=h.createProjectionLayer(Le),i.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),S=new cn(d.textureWidth,d.textureHeight,{format:yn,type:rn,depthTexture:new oi(d.textureWidth,d.textureHeight,Ue,void 0,void 0,void 0,void 0,void 0,void 0,Ee),stencilBuffer:b.stencil,colorSpace:e.outputColorSpace,samples:b.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let Ee={antialias:b.antialias,alpha:!0,depth:b.depth,stencil:b.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(i,t,Ee),i.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),S=new cn(f.framebufferWidth,f.framebufferHeight,{format:yn,type:rn,colorSpace:e.outputColorSpace,stencilBuffer:b.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}S.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await i.requestReferenceSpace(o),Xe.setContext(i),Xe.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return p.getDepthTexture()};function ne(K){for(let ve=0;ve<K.removed.length;ve++){let Ee=K.removed[ve],Ue=M.indexOf(Ee);Ue>=0&&(M[Ue]=null,A[Ue].disconnect(Ee))}for(let ve=0;ve<K.added.length;ve++){let Ee=K.added[ve],Ue=M.indexOf(Ee);if(Ue===-1){for(let Le=0;Le<A.length;Le++)if(Le>=M.length){M.push(Ee),Ue=Le;break}else if(M[Le]===null){M[Le]=Ee,Ue=Le;break}if(Ue===-1)break}let de=A[Ue];de&&de.connect(Ee)}}function X(K,ve){ve===null?K.matrixWorld.copy(K.matrix):K.matrixWorld.multiplyMatrices(ve.matrixWorld,K.matrix),K.matrixWorldInverse.copy(K.matrixWorld).invert()}this.updateCamera=function(K){if(i===null)return;let ve=K.near,Ee=K.far;p.texture!==null&&(p.depthNear>0&&(ve=p.depthNear),p.depthFar>0&&(Ee=p.depthFar)),P.near=F.near=C.near=ve,P.far=F.far=C.far=Ee,(B!==P.near||W!==P.far)&&(i.updateRenderState({depthNear:P.near,depthFar:P.far}),B=P.near,W=P.far),P.layers.mask=K.layers.mask|6,C.layers.mask=P.layers.mask&-5,F.layers.mask=P.layers.mask&-3;let Ue=K.parent,de=P.cameras;X(P,Ue);for(let Le=0;Le<de.length;Le++)X(de[Le],Ue);P.projectionMatrix.copy(C.projectionMatrix),P.projectionMatrixInverse.copy(C.projectionMatrixInverse),D===null&&K.isPerspectiveCamera&&(D={camera:K,fov:K.fov,zoom:K.zoom}),ie(K,P,Ue)};function ie(K,ve,Ee){Ee===null?K.matrix.copy(ve.matrixWorld):(K.matrix.copy(Ee.matrixWorld),K.matrix.invert(),K.matrix.multiply(ve.matrixWorld)),K.matrix.decompose(K.position,K.quaternion,K.scale),K.updateMatrixWorld(!0),K.projectionMatrix.copy(ve.projectionMatrix),K.projectionMatrixInverse.copy(ve.projectionMatrixInverse),K.isPerspectiveCamera&&(K.fov=Oi*2*Math.atan(1/K.projectionMatrix.elements[5]),K.zoom=1)}this.getCamera=function(){return P},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(K){l=K,d!==null&&(d.fixedFoveation=K),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=K)},this.hasDepthSensing=function(){return p.texture!==null},this.getDepthSensingMesh=function(){return p.getMesh(P)},this.getCameraTexture=function(K){return m[K]};let me=null;function be(K,ve){if(u=ve.getViewerPose(c||a),g=ve,u!==null){let Ee=u.views;f!==null&&(e.setRenderTargetFramebuffer(S,f.framebuffer),e.setRenderTarget(S));let Ue=!1;Ee.length!==P.cameras.length&&(P.cameras.length=0,Ue=!0);for(let Oe=0;Oe<Ee.length;Oe++){let qe=Ee[Oe],it=null;if(f!==null)it=f.getViewport(qe);else{let pe=h.getViewSubImage(d,qe);it=pe.viewport,Oe===0&&(e.setRenderTargetTextures(S,pe.colorTexture,pe.depthStencilTexture),e.setRenderTarget(S))}let te=k[Oe];te===void 0&&(te=new Nt,te.layers.enable(Oe),te.viewport=new lt,k[Oe]=te),te.matrix.fromArray(qe.transform.matrix),te.matrix.decompose(te.position,te.quaternion,te.scale),te.projectionMatrix.fromArray(qe.projectionMatrix),te.projectionMatrixInverse.copy(te.projectionMatrix).invert(),te.viewport.set(it.x,it.y,it.width,it.height),Oe===0&&(P.matrix.copy(te.matrix),P.matrix.decompose(P.position,P.quaternion,P.scale)),Ue===!0&&P.cameras.push(te)}let de=i.enabledFeatures;if(de&&de.includes("depth-sensing")&&i.depthUsage=="gpu-optimized"&&x){h=n.getBinding();let Oe=h.getDepthInformation(Ee[0]);Oe&&Oe.isValid&&Oe.texture&&p.init(Oe,i.renderState)}if(de&&de.includes("camera-access")&&x){e.state.unbindTexture(),h=n.getBinding();for(let Oe=0;Oe<Ee.length;Oe++){let qe=Ee[Oe].camera;if(qe){let it=m[qe];it||(it=new br,m[qe]=it);let te=h.getCameraImage(qe);it.sourceTexture=te}}}}for(let Ee=0;Ee<A.length;Ee++){let Ue=M[Ee],de=A[Ee];Ue!==null&&de!==void 0&&de.update(Ue,ve,c||a)}me&&me(K,ve),ve.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:ve}),g=null}let Xe=new jd;Xe.setAnimationLoop(be),this.setAnimationLoop=function(K){me=K},this.dispose=function(){}}},Wx=new Ye,cf=new Ke;cf.set(-1,0,0,0,1,0,0,0,1);function Xx(s,e){function t(p,m){p.matrixAutoUpdate===!0&&p.updateMatrix(),m.value.copy(p.matrix)}function n(p,m){m.color.getRGB(p.fogColor.value,Hc(s)),m.isFog?(p.fogNear.value=m.near,p.fogFar.value=m.far):m.isFogExp2&&(p.fogDensity.value=m.density)}function i(p,m,b,E,S){m.isNodeMaterial?m.uniformsNeedUpdate=!1:m.isMeshBasicMaterial?r(p,m):m.isMeshLambertMaterial?(r(p,m),m.envMap&&(p.envMapIntensity.value=m.envMapIntensity)):m.isMeshToonMaterial?(r(p,m),h(p,m)):m.isMeshPhongMaterial?(r(p,m),u(p,m),m.envMap&&(p.envMapIntensity.value=m.envMapIntensity)):m.isMeshStandardMaterial?(r(p,m),d(p,m),m.isMeshPhysicalMaterial&&f(p,m,S)):m.isMeshMatcapMaterial?(r(p,m),g(p,m)):m.isMeshDepthMaterial?r(p,m):m.isMeshDistanceMaterial?(r(p,m),x(p,m)):m.isMeshNormalMaterial?r(p,m):m.isLineBasicMaterial?(a(p,m),m.isLineDashedMaterial&&o(p,m)):m.isPointsMaterial?l(p,m,b,E):m.isSpriteMaterial?c(p,m):m.isShadowMaterial?(p.color.value.copy(m.color),p.opacity.value=m.opacity):m.isShaderMaterial&&(m.uniformsNeedUpdate=!1)}function r(p,m){p.opacity.value=m.opacity,m.color&&p.diffuse.value.copy(m.color),m.emissive&&p.emissive.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity),m.map&&(p.map.value=m.map,t(m.map,p.mapTransform)),m.alphaMap&&(p.alphaMap.value=m.alphaMap,t(m.alphaMap,p.alphaMapTransform)),m.bumpMap&&(p.bumpMap.value=m.bumpMap,t(m.bumpMap,p.bumpMapTransform),p.bumpScale.value=m.bumpScale,m.side===jt&&(p.bumpScale.value*=-1)),m.normalMap&&(p.normalMap.value=m.normalMap,t(m.normalMap,p.normalMapTransform),p.normalScale.value.copy(m.normalScale),m.side===jt&&p.normalScale.value.negate()),m.displacementMap&&(p.displacementMap.value=m.displacementMap,t(m.displacementMap,p.displacementMapTransform),p.displacementScale.value=m.displacementScale,p.displacementBias.value=m.displacementBias),m.emissiveMap&&(p.emissiveMap.value=m.emissiveMap,t(m.emissiveMap,p.emissiveMapTransform)),m.specularMap&&(p.specularMap.value=m.specularMap,t(m.specularMap,p.specularMapTransform)),m.alphaTest>0&&(p.alphaTest.value=m.alphaTest);let b=e.get(m),E=b.envMap,S=b.envMapRotation;E&&(p.envMap.value=E,p.envMapRotation.value.setFromMatrix4(Wx.makeRotationFromEuler(S)).transpose(),E.isCubeTexture&&E.isRenderTargetTexture===!1&&p.envMapRotation.value.premultiply(cf),p.reflectivity.value=m.reflectivity,p.ior.value=m.ior,p.refractionRatio.value=m.refractionRatio),m.lightMap&&(p.lightMap.value=m.lightMap,p.lightMapIntensity.value=m.lightMapIntensity,t(m.lightMap,p.lightMapTransform)),m.aoMap&&(p.aoMap.value=m.aoMap,p.aoMapIntensity.value=m.aoMapIntensity,t(m.aoMap,p.aoMapTransform))}function a(p,m){p.diffuse.value.copy(m.color),p.opacity.value=m.opacity,m.map&&(p.map.value=m.map,t(m.map,p.mapTransform))}function o(p,m){p.dashSize.value=m.dashSize,p.totalSize.value=m.dashSize+m.gapSize,p.scale.value=m.scale}function l(p,m,b,E){p.diffuse.value.copy(m.color),p.opacity.value=m.opacity,p.size.value=m.size*b,p.scale.value=E*.5,m.map&&(p.map.value=m.map,t(m.map,p.uvTransform)),m.alphaMap&&(p.alphaMap.value=m.alphaMap,t(m.alphaMap,p.alphaMapTransform)),m.alphaTest>0&&(p.alphaTest.value=m.alphaTest)}function c(p,m){p.diffuse.value.copy(m.color),p.opacity.value=m.opacity,p.rotation.value=m.rotation,m.map&&(p.map.value=m.map,t(m.map,p.mapTransform)),m.alphaMap&&(p.alphaMap.value=m.alphaMap,t(m.alphaMap,p.alphaMapTransform)),m.alphaTest>0&&(p.alphaTest.value=m.alphaTest)}function u(p,m){p.specular.value.copy(m.specular),p.shininess.value=Math.max(m.shininess,1e-4)}function h(p,m){m.gradientMap&&(p.gradientMap.value=m.gradientMap)}function d(p,m){p.metalness.value=m.metalness,m.metalnessMap&&(p.metalnessMap.value=m.metalnessMap,t(m.metalnessMap,p.metalnessMapTransform)),p.roughness.value=m.roughness,m.roughnessMap&&(p.roughnessMap.value=m.roughnessMap,t(m.roughnessMap,p.roughnessMapTransform)),m.envMap&&(p.envMapIntensity.value=m.envMapIntensity)}function f(p,m,b){p.ior.value=m.ior,m.diffuseRoughness>0&&(p.diffuseRoughness.value=m.diffuseRoughness,m.diffuseRoughnessMap&&(p.diffuseRoughnessMap.value=m.diffuseRoughnessMap,t(m.diffuseRoughnessMap,p.diffuseRoughnessMapTransform))),m.sheen>0&&(p.sheenColor.value.copy(m.sheenColor).multiplyScalar(m.sheen),p.sheenRoughness.value=m.sheenRoughness,m.sheenColorMap&&(p.sheenColorMap.value=m.sheenColorMap,t(m.sheenColorMap,p.sheenColorMapTransform)),m.sheenRoughnessMap&&(p.sheenRoughnessMap.value=m.sheenRoughnessMap,t(m.sheenRoughnessMap,p.sheenRoughnessMapTransform))),m.clearcoat>0&&(p.clearcoat.value=m.clearcoat,p.clearcoatRoughness.value=m.clearcoatRoughness,m.clearcoatMap&&(p.clearcoatMap.value=m.clearcoatMap,t(m.clearcoatMap,p.clearcoatMapTransform)),m.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=m.clearcoatRoughnessMap,t(m.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),m.clearcoatNormalMap&&(p.clearcoatNormalMap.value=m.clearcoatNormalMap,t(m.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(m.clearcoatNormalScale),m.side===jt&&p.clearcoatNormalScale.value.negate())),m.dispersion>0&&(p.dispersion.value=m.dispersion),m.retroreflectivity>0&&(p.retroreflectivity.value=m.retroreflectivity),m.iridescence>0&&(p.iridescence.value=m.iridescence,p.iridescenceIOR.value=m.iridescenceIOR,p.iridescenceThicknessMinimum.value=m.iridescenceThicknessMinimum,p.iridescenceThicknessMaximum.value=m.iridescenceThicknessMaximum,m.iridescenceMap&&(p.iridescenceMap.value=m.iridescenceMap,t(m.iridescenceMap,p.iridescenceMapTransform)),m.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=m.iridescenceThicknessMap,t(m.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),m.transmission>0&&(p.transmission.value=m.transmission,p.transmissionSamplerMap.value=b.texture,p.transmissionSamplerSize.value.set(b.width,b.height),m.transmissionMap&&(p.transmissionMap.value=m.transmissionMap,t(m.transmissionMap,p.transmissionMapTransform)),p.thickness.value=m.thickness,m.thicknessMap&&(p.thicknessMap.value=m.thicknessMap,t(m.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=m.attenuationDistance,p.attenuationColor.value.copy(m.attenuationColor)),m.anisotropy>0&&(p.anisotropyVector.value.set(m.anisotropy*Math.cos(m.anisotropyRotation),m.anisotropy*Math.sin(m.anisotropyRotation)),m.anisotropyMap&&(p.anisotropyMap.value=m.anisotropyMap,t(m.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=m.specularIntensity,p.specularColor.value.copy(m.specularColor),m.specularColorMap&&(p.specularColorMap.value=m.specularColorMap,t(m.specularColorMap,p.specularColorMapTransform)),m.specularIntensityMap&&(p.specularIntensityMap.value=m.specularIntensityMap,t(m.specularIntensityMap,p.specularIntensityMapTransform))}function g(p,m){m.matcap&&(p.matcap.value=m.matcap)}function x(p,m){let b=e.get(m).light;p.referencePosition.value.setFromMatrixPosition(b.matrixWorld),p.nearDistance.value=b.shadow.camera.near,p.farDistance.value=b.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:i}}function qx(s,e,t,n){let i={},r={};function a(b,E){let S=E.program;n.uniformBlockBinding(b,S,i[b.id])}function o(b,E){let S=i[b.id];S===void 0&&(g(b),S=l(b),i[b.id]=S,b.addEventListener("dispose",p));let A=E.program;n.updateUBOMapping(b,A);let M=e.render.frame;r[b.id]!==M&&(c(b),r[b.id]=M)}function l(b){let E=s.createBuffer(),S=b.__size,A=b.usage;return s.bindBuffer(s.UNIFORM_BUFFER,E),s.bufferData(s.UNIFORM_BUFFER,S,A),s.bindBuffer(s.UNIFORM_BUFFER,null),E}function c(b){let E=i[b.id],S=b.uniforms,A=b.__cache;s.bindBuffer(s.UNIFORM_BUFFER,E);for(let M=0,_=S.length;M<_;M++){let T=S[M];if(Array.isArray(T))for(let D=0,C=T.length;D<C;D++)u(T[D],M,D,A);else u(T,M,0,A)}s.bindBuffer(s.UNIFORM_BUFFER,null)}function u(b,E,S,A){if(d(b,E,S,A)===!0){let M=b.__offset,_=b.value;if(Array.isArray(_)){let T=0;for(let D=0;D<_.length;D++){let C=_[D],F=x(C,!0);h(C,b.__data,T),T+=F.storage/Float32Array.BYTES_PER_ELEMENT}}else h(_,b.__data,0);s.bufferSubData(s.UNIFORM_BUFFER,M,b.__data)}}function h(b,E,S){typeof b=="number"||typeof b=="boolean"?E[S]=b:b.isMatrix3?(E[S]=b.elements[0],E[S+1]=b.elements[1],E[S+2]=b.elements[2],E[S+3]=0,E[S+4]=b.elements[3],E[S+5]=b.elements[4],E[S+6]=b.elements[5],E[S+7]=0,E[S+8]=b.elements[6],E[S+9]=b.elements[7],E[S+10]=b.elements[8],E[S+11]=0):ArrayBuffer.isView(b)?E.set(b.subarray(0,E.length-S),S):b.toArray(E,S)}function d(b,E,S,A){let M=b.value,_=E+"_"+S;if(Array.isArray(M)){A[_]===void 0&&(A[_]=[]);let T=A[_],D=!1;for(let C=0;C<M.length;C++)f(M[C],T,C)===!0&&(D=!0);return D}return f(M,A,_)}function f(b,E,S){if(E[S]===void 0)return typeof b=="number"||typeof b=="boolean"?E[S]=b:ArrayBuffer.isView(b)?E[S]=b.slice():E[S]=b.clone(),!0;{let A=E[S];if(typeof b=="number"||typeof b=="boolean"){if(A!==b)return E[S]=b,!0}else{if(ArrayBuffer.isView(b))return!0;if(A.equals(b)===!1)return A.copy(b),!0}}return!1}function g(b){let E=b.uniforms,S=0,A=16;for(let _=0,T=E.length;_<T;_++){let D=Array.isArray(E[_])?E[_]:[E[_]];for(let C=0,F=D.length;C<F;C++){let k=D[C],P=Array.isArray(k.value)?k.value:[k.value],B=Array.isArray(E[_])||Array.isArray(k.value),W=S;for(let G=0,ne=P.length;G<ne;G++){let X=P[G],ie=x(X,B),me=S%A,be=me%ie.boundary,Xe=me+be;S+=be,Xe!==0&&A-Xe<ie.storage&&(S+=A-Xe),G===0&&(W=S),S+=ie.storage}let Z=k.type==="int"?Int32Array:k.type==="uint"?Uint32Array:Float32Array;k.__data=new Z((S-W)/Float32Array.BYTES_PER_ELEMENT),k.__offset=W}}let M=S%A;return M>0&&(S+=A-M),b.__size=S,b.__cache={},this}function x(b,E){let S={boundary:0,storage:0};return typeof b=="number"||typeof b=="boolean"?(S.boundary=4,S.storage=4):b.isVector2?(S.boundary=8,S.storage=8):b.isVector3||b.isColor?(S.boundary=16,S.storage=12):b.isVector4?(S.boundary=16,S.storage=16):b.isMatrix3?(S.boundary=16,S.storage=48):b.isMatrix4?(S.boundary=16,S.storage=64):b.isTexture?De("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(b)?(S.boundary=16,S.storage=b.byteLength):De("WebGLRenderer: Unsupported uniform value type.",b),E===!0&&(S.boundary=16,S.storage=Math.ceil(S.storage/16)*16),S}function p(b){let E=b.target;E.removeEventListener("dispose",p),s.deleteBuffer(i[E.id]),delete i[E.id],delete r[E.id]}function m(){for(let b in i)s.deleteBuffer(i[b]);i={},r={}}return{bind:a,update:o,dispose:m}}var Yx=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Kn=null;function Kx(){return Kn===null&&(Kn=new Ts(Yx,16,16,wi,Pn),Kn.name="DFG_LUT",Kn.minFilter=Dt,Kn.magFilter=Dt,Kn.wrapS=fn,Kn.wrapT=fn,Kn.generateMipmaps=!1,Kn.needsUpdate=!0),Kn}var hl=class{constructor(e={}){let{canvas:t=yd(),context:n=null,depth:i=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:u="default",failIfMajorPerformanceCaveat:h=!1,reversedDepthBuffer:d=!1,outputBufferType:f=rn}=e;this.isWebGLRenderer=!0;let g;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");g=n.getContextAttributes().alpha}else g=a;let x=f,p=new Set([wo,Ao,To]),m=new Set([rn,In,Os,Yi,Mo,So]),b=new Uint32Array(4),E=new Int32Array(4),S={textures:[],min:[],max:[],resolution:[],intensity:[]},A=null,M=null,_=[],T=[],D=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Xn,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let C=this,F=!1,k=null,P=null,B=null,W=null;this._outputColorSpace=Rt;let Z=0,G=0,ne=null,X=-1,ie=null,me=new lt,be=new lt,Xe=null,K=new Ge(0),ve=0,Ee=t.width,Ue=t.height,de=1,Le=null,pt=null,Oe=new lt(0,0,Ee,Ue),qe=new lt(0,0,Ee,Ue),it=!1,te=new Si,pe=new Qa,ce=!1,we=!1,ge=new Ye,Ve=new N,Ce=new lt,Ze={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Je=!1;function et(){return ne===null?de:1}let I=n;function St(v,L){return t.getContext(v,L)}let $e,ct,fe,vt,Be,Fe,R,y,O,se,Q,ue,_e,J,$,he,V,w,U,Y,j,ae,re;try{let v={alpha:!0,depth:i,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:u,failIfMajorPerformanceCaveat:h};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"188"}`),t.addEventListener("webglcontextlost",Re,!1),t.addEventListener("webglcontextrestored",Ae,!1),t.addEventListener("webglcontextcreationerror",oe,!1),I===null){let L="webgl2";if(I=St(L,v),I===null)throw St(L)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Te()}catch(v){throw t.removeEventListener("webglcontextlost",Re,!1),t.removeEventListener("webglcontextrestored",Ae,!1),t.removeEventListener("webglcontextcreationerror",oe,!1),He("WebGLRenderer: "+v.message),v}function Te(){$e=new r_(I),$e.init(),j=new Gx(I,$e),ct=new K0(I,$e,e,j),fe=new zx(I,$e),ct.reversedDepthBuffer&&d&&fe.buffers.depth.setReversed(!0),P=I.createFramebuffer(),B=I.createFramebuffer(),W=I.createFramebuffer(),vt=new l_(I),Be=new Ax,Fe=new kx(I,$e,fe,Be,ct,j,vt),R=new s_(C),y=new om(I),ae=new q0(I,y),O=new a_(I,y,vt,ae),se=new u_(I,O,y,ae,vt),w=new c_(I,ct,Fe),$=new Z0(Be),Q=new Tx(C,R,$e,ct,ae,$),ue=new Xx(C,Be),_e=new Ex,J=new Nx($e),V=new X0(C,R,fe,se,g,l),he=new Bx(C,se,ct),re=new qx(I,vt,ct,fe),U=new Y0(I,$e,vt),Y=new o_(I,$e,vt),vt.programs=Q.programs,C.capabilities=ct,C.extensions=$e,C.properties=Be,C.renderLists=_e,C.shadowMap=he,C.state=fe,C.info=vt}x!==rn&&(D=new d_(x,t.width,t.height,o,i,r));let ee=new nu(C,I);this.xr=ee,this.getContext=function(){return I},this.getContextAttributes=function(){return I.getContextAttributes()},this.forceContextLoss=function(){let v=$e.get("WEBGL_lose_context");v&&v.loseContext()},this.forceContextRestore=function(){let v=$e.get("WEBGL_lose_context");v&&v.restoreContext()},this.getPixelRatio=function(){return de},this.setPixelRatio=function(v){v===void 0||v===de||(de=v,this.setSize(Ee,Ue,!1))},this.getSize=function(v){return v.set(Ee,Ue)},this.setSize=function(v,L,q=!0){if(ee.isPresenting){De("WebGLRenderer: Can't change size while VR device is presenting.");return}Ee=v,Ue=L,t.width=Math.floor(v*de),t.height=Math.floor(L*de),q===!0&&(t.style.width=v+"px",t.style.height=L+"px"),D!==null&&D.setSize(t.width,t.height),this.setViewport(0,0,v,L)},this.getDrawingBufferSize=function(v){return v.set(Ee*de,Ue*de).floor()},this.setDrawingBufferSize=function(v,L,q){Ee=v,Ue=L,de=q,t.width=Math.floor(v*q),t.height=Math.floor(L*q),D!==null&&D.setSize(t.width,t.height),this.setViewport(0,0,v,L)},this.setEffects=function(v){if(x===rn){He("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(v){for(let L=0;L<v.length;L++)if(v[L].isOutputPass===!0){De("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}D.setEffects(v||[])},this.getCurrentViewport=function(v){return v.copy(me)},this.getViewport=function(v){return v.copy(Oe)},this.setViewport=function(v,L,q,z){v.isVector4?Oe.set(v.x,v.y,v.z,v.w):Oe.set(v,L,q,z),fe.viewport(me.copy(Oe).multiplyScalar(et()).round())},this.getScissor=function(v){return v.copy(qe)},this.setScissor=function(v,L,q,z){v.isVector4?qe.set(v.x,v.y,v.z,v.w):qe.set(v,L,q,z),fe.scissor(be.copy(qe).multiplyScalar(et()).round())},this.getScissorTest=function(){return it},this.setScissorTest=function(v){fe.setScissorTest(it=v)},this.setOpaqueSort=function(v){Le=v},this.setTransparentSort=function(v){pt=v},this.getClearColor=function(v){return v.copy(V.getClearColor())},this.setClearColor=function(){V.setClearColor(...arguments)},this.getClearAlpha=function(){return V.getClearAlpha()},this.setClearAlpha=function(){V.setClearAlpha(...arguments)},this.clear=function(v=!0,L=!0,q=!0){let z=0;if(v){let H=!1;if(ne!==null){let xe=ne.texture.format;H=p.has(xe)}if(H){let xe=ne.texture.type,Ie=m.has(xe),ye=V.getClearColor(),Se=V.getClearAlpha(),ke=ye.r,We=ye.g,rt=ye.b;Ie?(b[0]=ke,b[1]=We,b[2]=rt,b[3]=Se,I.clearBufferuiv(I.COLOR,0,b)):(E[0]=ke,E[1]=We,E[2]=rt,E[3]=Se,I.clearBufferiv(I.COLOR,0,E))}else z|=I.COLOR_BUFFER_BIT}L&&(z|=I.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),q&&(z|=I.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),z!==0&&I.clear(z)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(v){v.setRenderer(this),k=v},this.dispose=function(){t.removeEventListener("webglcontextlost",Re,!1),t.removeEventListener("webglcontextrestored",Ae,!1),t.removeEventListener("webglcontextcreationerror",oe,!1),D!==null&&D.dispose(),V.dispose(),_e.dispose(),J.dispose(),Fe.dispose(),Be.dispose(),R.dispose(),se.dispose(),O.dispose(),ae.dispose(),re.dispose(),Q.dispose(),ee.dispose(),ee.removeEventListener("sessionstart",en),ee.removeEventListener("sessionend",$n),Mn.stop()};function Re(v){v.preventDefault(),ur("WebGLRenderer: Context Lost."),F=!0}function Ae(){ur("WebGLRenderer: Context Restored."),F=!1;let v=vt.autoReset,L=he.enabled,q=he.autoUpdate,z=he.needsUpdate,H=he.type;Te(),vt.autoReset=v,he.enabled=L,he.autoUpdate=q,he.needsUpdate=z,he.type=H}function oe(v){He("WebGLRenderer: A WebGL context could not be created. Reason: ",v.statusMessage)}function ze(v){let L=v.target;L.removeEventListener("dispose",ze),_t(L)}function _t(v){an(v),Be.remove(v)}function an(v){let L=Be.get(v).programs;L!==void 0&&(L.forEach(function(q){Q.releaseProgram(q)}),(v.isShaderMaterial||v.isNodeMaterial)&&Q.releaseShaderCache(v))}this.renderBufferDirect=function(v,L,q,z,H,xe){L===null&&(L=Ze);let Ie=H.isMesh&&H.matrixWorld.determinantAffine()<0,ye=Mf(v,L,q,z,H);fe.setMaterial(z,Ie);let Se=q.index,ke=1;if(z.wireframe===!0){if(Se=O.getWireframeAttribute(q),Se===void 0)return;ke=2}let We=q.drawRange,rt=q.attributes.position,Ne=We.start*ke,st=(We.start+We.count)*ke;xe!==null&&(Ne=Math.max(Ne,xe.start*ke),st=Math.min(st,(xe.start+xe.count)*ke)),Se!==null?(Ne=Math.max(Ne,0),st=Math.min(st,Se.count)):rt!=null&&(Ne=Math.max(Ne,0),st=Math.min(st,rt.count));let At=st-Ne;if(At<0||At===1/0)return;ae.setup(H,z,ye,q,Se);let xt,mt=U;if(Se!==null&&(xt=y.get(Se),mt=Y,mt.setIndex(xt)),H.isMesh)z.wireframe===!0?(fe.setLineWidth(z.wireframeLinewidth*et()),mt.setMode(I.LINES)):mt.setMode(I.TRIANGLES);else if(H.isLine){let Ht=z.linewidth;Ht===void 0&&(Ht=1),fe.setLineWidth(Ht*et()),H.isLineSegments?mt.setMode(I.LINES):H.isLineLoop?mt.setMode(I.LINE_LOOP):mt.setMode(I.LINE_STRIP)}else H.isPoints?mt.setMode(I.POINTS):H.isSprite&&mt.setMode(I.TRIANGLES);if(H.isBatchedMesh)if($e.get("WEBGL_multi_draw"))mt.renderMultiDraw(H._multiDrawStarts,H._multiDrawCounts,H._multiDrawCount);else{let Ht=H._multiDrawStarts,Pe=H._multiDrawCounts,Yt=H._multiDrawCount,ut=Se?y.get(Se).bytesPerElement:1,Ri=Be.get(z).currentProgram.getUniforms();for(let Vt=0;Vt<Yt;Vt++)Ri.setValue(I,"_gl_DrawID",Vt),mt.render(Ht[Vt]/ut,Pe[Vt])}else if(H.isInstancedMesh)mt.renderInstances(Ne,At,H.count);else if(q.isInstancedBufferGeometry){let Ht=q._maxInstanceCount!==void 0?q._maxInstanceCount:1/0,Pe=Math.min(q.instanceCount,Ht);mt.renderInstances(Ne,At,Pe)}else mt.render(Ne,At)};function qs(v,L,q,z){k!==null&&v.isNodeMaterial&&k.setObject(z,v),ce===!0&&$.setState(v,q,!1),v.transparent===!0&&v.side===xn&&v.forceSinglePass===!1?(v.side=jt,v.needsUpdate=!0,Ys(v,L,z),v.side=Wn,v.needsUpdate=!0,Ys(v,L,z),v.side=xn):Ys(v,L,z)}this.compile=function(v,L,q=null){q===null&&(q=v),k!==null&&k.renderStart(v,L,q),M=J.get(q),M.init(L),T.push(M),q.traverseVisible(function(H){H.isLight&&H.layers.test(L.layers)&&(M.pushLight(H),H.castShadow&&M.pushShadow(H))}),v!==q&&v.traverseVisible(function(H){H.isLight&&H.layers.test(L.layers)&&(M.pushLight(H),H.castShadow&&M.pushShadow(H))}),M.setupLights(),k!==null&&k.updateLights(M.state.lightsArray),we=this.localClippingEnabled,ce=$.init(this.clippingPlanes,we),ce===!0&&$.setGlobalState(this.clippingPlanes,L),k!==null&&he.render(M.state.shadowsArray,q,L);let z=new Set;return v.traverse(function(H){if(!(H.isMesh||H.isPoints||H.isLine||H.isSprite))return;let xe=H.material;if(xe)if(Array.isArray(xe))for(let Ie=0;Ie<xe.length;Ie++){let ye=xe[Ie];qs(ye,q,L,H),z.add(ye)}else qs(xe,q,L,H),z.add(xe)}),M=T.pop(),k!==null&&k.renderEnd(),z},this.compileAsync=function(v,L,q=null){let z=this.compile(v,L,q);return new Promise(H=>{function xe(){if(z.forEach(function(Ie){let Se=Be.get(Ie).currentProgram;(Se===void 0||Se.isReady())&&z.delete(Ie)}),z.size===0){H(v);return}setTimeout(xe,10)}$e.get("KHR_parallel_shader_compile")!==null?xe():setTimeout(xe,10)})};let ht=null;function Gt(v){ht&&ht(v)}function en(){Mn.stop()}function $n(){Mn.start()}let Mn=new jd;Mn.setAnimationLoop(Gt),typeof self<"u"&&Mn.setContext(self),this.setAnimationLoop=function(v){ht=v,ee.setAnimationLoop(v),v===null?Mn.stop():Mn.start()},ee.addEventListener("sessionstart",en),ee.addEventListener("sessionend",$n),this.render=function(v,L){if(L!==void 0&&L.isCamera!==!0){He("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(F===!0)return;k!==null&&k.renderStart(v,L);let q=ee.enabled===!0&&ee.isPresenting===!0,z=D!==null&&(ne===null||q)&&D.begin(C,ne);if(v.matrixWorldAutoUpdate===!0&&v.updateMatrixWorld(),L.parent===null&&L.matrixWorldAutoUpdate===!0&&L.updateMatrixWorld(),ee.enabled===!0&&ee.isPresenting===!0&&(D===null||D.isCompositing()===!1)&&(ee.cameraAutoUpdate===!0&&ee.updateCamera(L),L=ee.getCamera()),v.isScene===!0&&v.onBeforeRender(C,v,L,ne),M=J.get(v,T.length),M.init(L),M.state.textureUnits=Fe.getTextureUnits(),T.push(M),ge.multiplyMatrices(L.projectionMatrix,L.matrixWorldInverse),L.isArrayCamera?pe.setFromArrayCamera(L):te.setFromProjectionMatrix(ge,pn,L.reversedDepth),we=this.localClippingEnabled,ce=$.init(this.clippingPlanes,we),A=_e.get(v,_.length),A.init(),_.push(A),this.info.render.frame++,ee.enabled===!0&&ee.isPresenting===!0){let Ie=C.xr.getDepthSensingMesh();Ie!==null&&_l(Ie,L,-1/0,C.sortObjects)}_l(v,L,0,C.sortObjects),A.finish(),k!==null&&k.updateLights(M.state.lightsArray),C.sortObjects===!0&&A.sort(Le,pt),Je=ee.enabled===!1||ee.isPresenting===!1||ee.hasDepthSensing()===!1,Je&&V.addToRenderList(A,v),this.info.autoReset===!0&&this.info.reset(),ce===!0&&$.beginShadows();let H=M.state.shadowsArray;if(he.render(H,v,L),ce===!0&&$.endShadows(),(z&&D.hasRenderPass())===!1){let Ie=A.opaque,ye=A.transmissive;if(M.setupLights(),L.isArrayCamera){let Se=L.cameras;if(ye.length>0)for(let ke=0,We=Se.length;ke<We;ke++){let rt=Se[ke];Fu(Ie,ye,v,rt)}Je&&V.render(v);for(let ke=0,We=Se.length;ke<We;ke++){let rt=Se[ke];Uu(A,v,rt,rt.viewport)}}else ye.length>0&&Fu(Ie,ye,v,L),Je&&V.render(v),Uu(A,v,L)}ne!==null&&G===0&&(Fe.updateMultisampleRenderTarget(ne),Fe.updateRenderTargetMipmap(ne)),z&&D.end(C),v.isScene===!0&&v.onAfterRender(C,v,L),ae.resetDefaultState(),X=-1,ie=null,T.pop(),T.length>0?(M=T[T.length-1],Fe.setTextureUnits(M.state.textureUnits),ce===!0&&$.setGlobalState(C.clippingPlanes,M.state.camera)):M=null,_.pop(),_.length>0?A=_[_.length-1]:A=null,k!==null&&k.renderEnd()};function _l(v,L,q,z){if(v.visible===!1)return;if(v.layers.test(L.layers)){if(v.isGroup)q=v.renderOrder;else if(v.isLOD)v.autoUpdate===!0&&v.update(L);else if(v.isLight)M.pushLight(v),v.castShadow&&M.pushShadow(v);else if(v.isSprite){let Ie=L.isArrayCamera?pe:te;if(!v.frustumCulled||v.intersectsFrustum(Ie)){z&&Ce.setFromMatrixPosition(v.matrixWorld).applyMatrix4(ge);let ye=se.update(v),Se=v.material;Se.visible&&A.push(v,ye,Se,q,Ce.z,null,L)}}else if(v.isMesh||v.isLine||v.isPoints){let Ie=L.isArrayCamera?pe:te;if(!v.frustumCulled||v.intersectsFrustum(Ie)){let ye=se.update(v),Se=v.material;if(z&&(v.boundingSphere!==void 0?(v.boundingSphere===null&&v.computeBoundingSphere(),Ce.copy(v.boundingSphere.center)):(ye.boundingSphere===null&&ye.computeBoundingSphere(),Ce.copy(ye.boundingSphere.center)),Ce.applyMatrix4(v.matrixWorld).applyMatrix4(ge)),Array.isArray(Se)){let ke=ye.groups;for(let We=0,rt=ke.length;We<rt;We++){let Ne=ke[We],st=Se[Ne.materialIndex];st&&st.visible&&A.push(v,ye,st,q,Ce.z,Ne,L)}}else Se.visible&&A.push(v,ye,Se,q,Ce.z,null,L)}}}let xe=v.children;for(let Ie=0,ye=xe.length;Ie<ye;Ie++)_l(xe[Ie],L,q,z)}function Uu(v,L,q,z){let{opaque:H,transmissive:xe,transparent:Ie}=v;M.setupLightsView(q),ce===!0&&$.setGlobalState(C.clippingPlanes,q),z&&fe.viewport(me.copy(z)),H.length>0&&oa(H,L,q),xe.length>0&&oa(xe,L,q),Ie.length>0&&oa(Ie,L,q),fe.buffers.depth.setTest(!0),fe.buffers.depth.setMask(!0),fe.buffers.color.setMask(!0),fe.setPolygonOffset(!1)}function Fu(v,L,q,z){if((q.isScene===!0?q.overrideMaterial:null)!==null)return;if(M.state.transmissionRenderTarget[z.id]===void 0){let Ne=$e.has("EXT_color_buffer_half_float")||$e.has("EXT_color_buffer_float");M.state.transmissionRenderTarget[z.id]=new cn(1,1,{generateMipmaps:!0,type:Ne?Pn:rn,minFilter:qn,samples:Math.max(4,ct.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:tt.workingColorSpace})}let xe=M.state.transmissionRenderTarget[z.id],Ie=z.viewport||me;xe.setSize(Ie.z*C.transmissionResolutionScale,Ie.w*C.transmissionResolutionScale);let ye=C.getRenderTarget(),Se=C.getActiveCubeFace(),ke=C.getActiveMipmapLevel();C.setRenderTarget(xe),C.getClearColor(K),ve=C.getClearAlpha(),ve<1&&C.setClearColor(16777215,.5),C.clear(),Je&&V.render(q);let We=C.toneMapping;C.toneMapping=Xn;let rt=z.viewport;if(z.viewport!==void 0&&(z.viewport=void 0),M.setupLightsView(z),ce===!0&&$.setGlobalState(C.clippingPlanes,z),oa(v,q,z),Fe.updateMultisampleRenderTarget(xe),Fe.updateRenderTargetMipmap(xe),$e.has("WEBGL_multisampled_render_to_texture")===!1){let Ne=!1;for(let st=0,At=L.length;st<At;st++){let xt=L[st],{object:mt,geometry:Ht,material:Pe,group:Yt}=xt;if(Pe.side===xn&&mt.layers.test(z.layers)){let ut=Pe.side;Pe.side=jt,Pe.needsUpdate=!0,Ou(mt,q,z,Ht,Pe,Yt),Pe.side=ut,Pe.needsUpdate=!0,Ne=!0}}Ne===!0&&(Fe.updateMultisampleRenderTarget(xe),Fe.updateRenderTargetMipmap(xe))}C.setRenderTarget(ye,Se,ke),C.setClearColor(K,ve),rt!==void 0&&(z.viewport=rt),C.toneMapping=We}function oa(v,L,q){let z=L.isScene===!0?L.overrideMaterial:null;for(let H=0,xe=v.length;H<xe;H++){let Ie=v[H],{object:ye,geometry:Se,group:ke}=Ie,We=Ie.material;We.allowOverride===!0&&z!==null&&(We=z),ye.layers.test(q.layers)&&Ou(ye,L,q,Se,We,ke)}}function Ou(v,L,q,z,H,xe){k!==null&&H.isNodeMaterial&&k.setObject(v,H),v.onBeforeRender(C,L,q,z,H,xe),v.modelViewMatrix.multiplyMatrices(q.matrixWorldInverse,v.matrixWorld),v.normalMatrix.getNormalMatrix(v.modelViewMatrix),H.onBeforeRender(C,L,q,z,v,xe),H.transparent===!0&&H.side===xn&&H.forceSinglePass===!1?(H.side=jt,H.needsUpdate=!0,C.renderBufferDirect(q,L,z,H,v,xe),H.side=Wn,H.needsUpdate=!0,C.renderBufferDirect(q,L,z,H,v,xe),H.side=xn):C.renderBufferDirect(q,L,z,H,v,xe),v.onAfterRender(C,L,q,z,H,xe)}function Bu(v){let L=0;for(let q of v)q.texture!==null&&L++;return L}function Ys(v,L,q){L.isScene!==!0&&(L=Ze);let z=Be.get(v),H=M.state.lights,xe=M.state.shadowsArray,Ie=H.state.version,ye=Q.getParameters(v,H.state,xe,L,q,M.state.lightProbeGridArray),Se=Q.getProgramCacheKey(ye),ke=z.programs;z.environment=v.isMeshStandardMaterial||v.isMeshLambertMaterial||v.isMeshPhongMaterial?L.environment:null,z.fog=L.fog;let We=v.isMeshStandardMaterial||v.isMeshLambertMaterial&&!v.envMap||v.isMeshPhongMaterial&&!v.envMap;z.envMap=R.get(v.envMap||z.environment,We),z.envMapRotation=z.environment!==null&&v.envMap===null?L.environmentRotation:v.envMapRotation,ke===void 0&&(v.addEventListener("dispose",ze),ke=new Map,z.programs=ke,z.programVariants=new Map);let rt=ke.get(Se);if(rt!==void 0){if(z.currentProgram===rt&&z.lightsStateVersion===Ie)return ku(v,ye),rt}else ye.uniforms=Q.getUniforms(v),k!==null&&v.isNodeMaterial&&k.build(v,q,ye),v.onBeforeCompile(ye,C),rt=Q.acquireProgram(ye,Se),ke.set(Se,rt),z.uniforms=ye.uniforms;let Ne=z.uniforms;return(!v.isShaderMaterial&&!v.isRawShaderMaterial||v.clipping===!0)&&(Ne.clippingPlanes=$.uniform),ku(v,ye),z.needsLights=bf(v),z.lightsStateVersion=Ie,z.needsLights&&(Ne.ambientLightColor.value=H.state.ambient,Ne.sunLights.value=H.state.sun,Ne.sunLightShadows.value=H.state.sunShadow,Ne.directionalLights.value=H.state.directional,Ne.directionalLightShadows.value=H.state.directionalShadow,Ne.spotLights.value=H.state.spot,Ne.spotLightShadows.value=H.state.spotShadow,Ne.rectAreaLights.value=H.state.rectArea,Ne.ltc_1.value=H.state.rectAreaLTC1,Ne.ltc_2.value=H.state.rectAreaLTC2,Ne.pointLights.value=H.state.point,Ne.pointLightShadows.value=H.state.pointShadow,Ne.hemisphereLights.value=H.state.hemi,Ne.sunShadowMatrix.value=H.state.sunShadowMatrix,Ne.sunShadowCascade.value=H.state.sunShadowCascade,Ne.directionalShadowMatrix.value=H.state.directionalShadowMatrix,Ne.spotLightMatrix.value=H.state.spotLightMatrix,Ne.spotLightMap.value=H.state.spotLightMap,Ne.pointShadowMatrix.value=H.state.pointShadowMatrix),z.numLightProbeGrids=Bu(M.state.lightProbeGridArray),z.currentProgram=rt,z.uniformsList=null,rt}function vf(v,L,q,z,H){let xe=Be.get(v),Ie=xe.currentProgram.id+","+z+","+H,ye=xe.programVariants.get(Ie);return ye===void 0?(ye=Ys(v,L,q),xe.programVariants.set(Ie,ye)):(xe.currentProgram=ye,xe.uniformsList=null,xe.outputColorSpace=z,xe.toneMapping=H),ye}function zu(v){if(v.uniformsList===null){let L=v.currentProgram.getUniforms();v.uniformsList=zs.seqWithValue(L.seq,v.uniforms)}return v.uniformsList}function ku(v,L){let q=Be.get(v);q.outputColorSpace=L.outputColorSpace,q.batching=L.batching,q.batchingColor=L.batchingColor,q.instancing=L.instancing,q.instancingColor=L.instancingColor,q.instancingMorph=L.instancingMorph,q.skinning=L.skinning,q.morphTargets=L.morphTargets,q.morphNormals=L.morphNormals,q.morphColors=L.morphColors,q.morphTargetsCount=L.morphTargetsCount,q.numClippingPlanes=L.numClippingPlanes,q.numIntersection=L.numClipIntersection,q.vertexAlphas=L.vertexAlphas,q.vertexTangents=L.vertexTangents,q.toneMapping=L.toneMapping}function Mf(v,L,q,z,H){L.isScene!==!0&&(L=Ze),Fe.resetTextureUnits();let xe=L.fog,Ie=z.isMeshStandardMaterial||z.isMeshLambertMaterial||z.isMeshPhongMaterial?L.environment:null,ye=ne===null?C.outputColorSpace:ne.isXRRenderTarget===!0?ne.texture.colorSpace:tt.workingColorSpace,Se=z.isMeshStandardMaterial||z.isMeshLambertMaterial&&!z.envMap||z.isMeshPhongMaterial&&!z.envMap,ke=R.get(z.envMap||Ie,Se),We=z.vertexColors===!0&&!!q.attributes.color&&q.attributes.color.itemSize===4,rt=!!q.attributes.tangent&&(!!z.normalMap||z.anisotropy>0),Ne=!!q.morphAttributes.position,st=!!q.morphAttributes.normal,At=!!q.morphAttributes.color,xt=Xn;z.toneMapped&&(ne===null||ne.isXRRenderTarget===!0)&&(xt=C.toneMapping);let mt=q.morphAttributes.position||q.morphAttributes.normal||q.morphAttributes.color,Ht=mt!==void 0?mt.length:0,Pe=Be.get(z),Yt=M.state.lights;if(ce===!0&&(we===!0||v!==ie)){let Mt=v===ie&&z.id===X;$.setState(z,v,Mt)}let ut=!1,Ri=!1;z.version===Pe.__version?Pe.needsLights&&Pe.lightsStateVersion!==Yt.state.version||H.isBatchedMesh&&Pe.batching===!1||!H.isBatchedMesh&&Pe.batching===!0||H.isBatchedMesh&&Pe.batchingColor===!0&&H._colorsTexture===null||H.isBatchedMesh&&Pe.batchingColor===!1&&H._colorsTexture!==null||H.isInstancedMesh&&Pe.instancing===!1||!H.isInstancedMesh&&Pe.instancing===!0||H.isSkinnedMesh&&Pe.skinning===!1||!H.isSkinnedMesh&&Pe.skinning===!0||H.isInstancedMesh&&Pe.instancingColor===!0&&H.instanceColor===null||H.isInstancedMesh&&Pe.instancingColor===!1&&H.instanceColor!==null||H.isInstancedMesh&&Pe.instancingMorph===!0&&H.morphTexture===null||H.isInstancedMesh&&Pe.instancingMorph===!1&&H.morphTexture!==null||Pe.envMap!==ke||z.fog===!0&&Pe.fog!==xe||Pe.numClippingPlanes!==void 0&&(Pe.numClippingPlanes!==$.numPlanes||Pe.numIntersection!==$.numIntersection)||Pe.vertexAlphas!==We||Pe.vertexTangents!==rt||Pe.morphTargets!==Ne||Pe.morphNormals!==st||Pe.morphColors!==At||Pe.morphTargetsCount!==Ht||Pe.numLightProbeGrids!==Bu(M.state.lightProbeGridArray)?ut=!0:(Pe.outputColorSpace!==ye||Pe.toneMapping!==xt)&&(Ri=!0):(ut=!0,Pe.__version=z.version);let Vt=Pe.currentProgram;(ut===!0||Ri===!0)&&(Vt=Ri===!0?vf(z,L,H,ye,xt):Ys(z,L,H),k&&z.isNodeMaterial&&k.onUpdateProgram(z,Vt,Pe));let la=!1,mi=!1,Ci=!1,ot=Vt.getUniforms(),Bt=Pe.uniforms;if(fe.useProgram(Vt.program)&&(la=!0,mi=!0,Ci=!0),z.id!==X&&(X=z.id,mi=!0),la||ie!==v){fe.buffers.depth.getReversed()&&v.reversedDepth!==!0&&(v._reversedDepth=!0,v.updateProjectionMatrix()),ot.setValue(I,"projectionMatrix",v.projectionMatrix),ot.setValue(I,"viewMatrix",v.matrixWorldInverse);let Lt=ot.map.cameraPosition;Lt!==void 0&&Lt.setValue(I,Ve.setFromMatrixPosition(v.matrixWorld)),ct.logarithmicDepthBuffer&&ot.setValue(I,"logDepthBufFC",2/(Math.log(v.far+1)/Math.LN2)),(z.isMeshPhongMaterial||z.isMeshToonMaterial||z.isMeshLambertMaterial||z.isMeshBasicMaterial||z.isMeshStandardMaterial||z.isShaderMaterial)&&ot.setValue(I,"isOrthographic",v.isOrthographicCamera===!0),ie!==v&&(ie=v,mi=!0,Ci=!0)}if(Pe.needsLights&&(Yt.state.sunShadowMap.length>0&&ot.setValue(I,"sunShadowMap",Yt.state.sunShadowMap,Fe),Yt.state.directionalShadowMap.length>0&&ot.setValue(I,"directionalShadowMap",Yt.state.directionalShadowMap,Fe),Yt.state.spotShadowMap.length>0&&ot.setValue(I,"spotShadowMap",Yt.state.spotShadowMap,Fe),Yt.state.pointShadowMap.length>0&&ot.setValue(I,"pointShadowMap",Yt.state.pointShadowMap,Fe)),H.isSkinnedMesh){ot.setOptional(I,H,"bindMatrix"),ot.setOptional(I,H,"bindMatrixInverse");let Mt=H.skeleton;Mt&&(Mt.boneTexture===null&&Mt.computeBoneTexture(),ot.setValue(I,"boneTexture",Mt.boneTexture,Fe))}H.isBatchedMesh&&(ot.setOptional(I,H,"batchingTexture"),ot.setValue(I,"batchingTexture",H._matricesTexture,Fe),ot.setOptional(I,H,"batchingIdTexture"),ot.setValue(I,"batchingIdTexture",H._indirectTexture,Fe),ot.setOptional(I,H,"batchingColorTexture"),H._colorsTexture!==null&&ot.setValue(I,"batchingColorTexture",H._colorsTexture,Fe));let Sn=q.morphAttributes;if((Sn.position!==void 0||Sn.normal!==void 0||Sn.color!==void 0)&&w.update(H,q,Vt),(mi||Pe.receiveShadow!==H.receiveShadow)&&(Pe.receiveShadow=H.receiveShadow,ot.setValue(I,"receiveShadow",H.receiveShadow)),(z.isMeshStandardMaterial||z.isMeshLambertMaterial||z.isMeshPhongMaterial)&&z.envMap===null&&L.environment!==null&&(Bt.envMapIntensity.value=L.environmentIntensity),Bt.dfgLUT!==void 0&&(Bt.dfgLUT.value=Kx()),mi){if(ot.setValue(I,"toneMappingExposure",C.toneMappingExposure),Pe.needsLights&&Sf(Bt,Ci),xe&&z.fog===!0&&ue.refreshFogUniforms(Bt,xe),ue.refreshMaterialUniforms(Bt,z,de,Ue,M.state.transmissionRenderTarget[v.id]),Pe.needsLights&&Pe.numLightProbeGrids>0){let Mt=S,Lt=0;for(let Nn of M.state.lightProbeGridArray)Nn.texture!==null&&(Mt.textures[Lt]=Nn.texture,Mt.min[Lt]=Nn.boundingBox.min,Mt.max[Lt]=Nn.boundingBox.max,Mt.resolution[Lt]=Nn.resolution,Mt.intensity[Lt]=Nn.intensity,Lt++);for(let Nn in Mt)Mt[Nn].length=Lt;Bt.probesSH.value=Mt.textures,Bt.probesMin.value=Mt.min,Bt.probesMax.value=Mt.max,Bt.probesResolution.value=Mt.resolution,Bt.probesIntensity.value=Mt.intensity}zs.upload(I,zu(Pe),Bt,Fe)}if(z.isShaderMaterial&&z.uniformsNeedUpdate===!0&&(zs.upload(I,zu(Pe),Bt,Fe),z.uniformsNeedUpdate=!1),z.isSpriteMaterial&&ot.setValue(I,"center",H.center),ot.setValue(I,"modelViewMatrix",H.modelViewMatrix),ot.setValue(I,"normalMatrix",H.normalMatrix),ot.setValue(I,"modelMatrix",H.matrixWorld),z.uniformsGroups!==void 0){let Mt=z.uniformsGroups;for(let Lt=0,Nn=Mt.length;Lt<Nn;Lt++){let Hu=Mt[Lt];re.update(Hu,Vt),re.bind(Hu,Vt)}}return Vt}function Sf(v,L){v.ambientLightColor.needsUpdate=L,v.sunLights.needsUpdate=L,v.sunLightShadows.needsUpdate=L,v.directionalLights.needsUpdate=L,v.directionalLightShadows.needsUpdate=L,v.pointLights.needsUpdate=L,v.pointLightShadows.needsUpdate=L,v.spotLights.needsUpdate=L,v.spotLightShadows.needsUpdate=L,v.rectAreaLights.needsUpdate=L,v.hemisphereLights.needsUpdate=L}function bf(v){return v.isMeshLambertMaterial||v.isMeshToonMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isShadowMaterial||v.isShaderMaterial&&v.lights===!0}this.getActiveCubeFace=function(){return Z},this.getActiveMipmapLevel=function(){return G},this.getRenderTarget=function(){return ne},this.setRenderTargetTextures=function(v,L,q){let z=Be.get(v);z.__autoAllocateDepthBuffer=v.resolveDepthBuffer===!1,z.__autoAllocateDepthBuffer===!1&&(z.__useRenderToTexture=!1),Be.get(v.texture).__webglTexture=L,Be.get(v.depthTexture).__webglTexture=z.__autoAllocateDepthBuffer?void 0:q,z.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(v,L){let q=Be.get(v);q.__webglFramebuffer=L,q.__useDefaultFramebuffer=L===void 0},this.setRenderTarget=function(v,L=0,q=0){ne=v,Z=L,G=q;let z=null,H=!1,xe=!1;if(v){let ye=Be.get(v);if(ye.__useDefaultFramebuffer!==void 0){fe.bindFramebuffer(I.FRAMEBUFFER,ye.__webglFramebuffer),me.copy(v.viewport),be.copy(v.scissor),Xe=v.scissorTest,fe.viewport(me),fe.scissor(be),fe.setScissorTest(Xe),X=-1;return}else if(ye.__webglFramebuffer===void 0)Fe.setupRenderTarget(v);else if(ye.__hasExternalTextures)Fe.rebindTextures(v,Be.get(v.texture).__webglTexture,Be.get(v.depthTexture).__webglTexture);else if(v.depthBuffer){let We=v.depthTexture;if(ye.__boundDepthTexture!==We){if(We!==null&&Be.has(We)&&(v.width!==We.image.width||v.height!==We.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Fe.setupDepthRenderbuffer(v)}}let Se=v.texture;(Se.isData3DTexture||Se.isDataArrayTexture||Se.isCompressedArrayTexture)&&(xe=!0);let ke=Be.get(v).__webglFramebuffer;v.isWebGLCubeRenderTarget?(Array.isArray(ke[L])?z=ke[L][q]:z=ke[L],H=!0):v.samples>0&&Fe.useMultisampledRTT(v)===!1?z=Be.get(v).__webglMultisampledFramebuffer:Array.isArray(ke)?z=ke[q]:z=ke,me.copy(v.viewport),be.copy(v.scissor),Xe=v.scissorTest}else me.copy(Oe).multiplyScalar(de).round(),be.copy(qe).multiplyScalar(de).round(),Xe=it;if(q!==0&&(z=P),fe.bindFramebuffer(I.FRAMEBUFFER,z)&&fe.drawBuffers(v,z),fe.viewport(me),fe.scissor(be),fe.setScissorTest(Xe),H){let ye=Be.get(v.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_CUBE_MAP_POSITIVE_X+L,ye.__webglTexture,q)}else if(xe){let ye=L;for(let Se=0;Se<v.textures.length;Se++){let ke=Be.get(v.textures[Se]);I.framebufferTextureLayer(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0+Se,ke.__webglTexture,q,ye)}}else if(v!==null&&q!==0){let ye=Be.get(v.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,ye.__webglTexture,q)}X=-1};function Gu(v){let L=Be.get(v);return(L.__readFormat!==v.format||L.__readType!==v.type)&&(L.__readFormat=v.format,L.__readType=v.type,L.__formatReadable=ct.textureFormatReadable(v.format),L.__typeReadable=ct.textureTypeReadable(v.type)),L}this.readRenderTargetPixels=function(v,L,q,z,H,xe,Ie,ye=0){if(!(v&&v.isWebGLRenderTarget)){He("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Se=Be.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&Ie!==void 0&&(Se=Se[Ie]),Array.isArray(Se)&&(Se=Se[0]),Se){let ke=fe.getBoundFramebuffer(I.READ_FRAMEBUFFER);fe.bindFramebuffer(I.READ_FRAMEBUFFER,Se);try{let We=v.textures[ye],rt=We.format,Ne=We.type;v.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+ye);let st=Gu(We);if(st.__formatReadable===!1){He("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(st.__typeReadable===!1){He("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}L>=0&&L<=v.width-z&&q>=0&&q<=v.height-H&&I.readPixels(L,q,z,H,j.convert(rt),j.convert(Ne),xe)}finally{fe.bindFramebuffer(I.READ_FRAMEBUFFER,ke)}}},this.readRenderTargetPixelsAsync=async function(v,L,q,z,H,xe,Ie,ye=0){if(!(v&&v.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Se=Be.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&Ie!==void 0&&(Se=Se[Ie]),Array.isArray(Se)&&(Se=Se[0]),Se)if(L>=0&&L<=v.width-z&&q>=0&&q<=v.height-H){let ke=fe.getBoundFramebuffer(I.READ_FRAMEBUFFER);fe.bindFramebuffer(I.READ_FRAMEBUFFER,Se);let We=v.textures[ye],rt=We.format,Ne=We.type;v.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+ye);let st=Gu(We);if(st.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(st.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let At=I.createBuffer();I.bindBuffer(I.PIXEL_PACK_BUFFER,At),I.bufferData(I.PIXEL_PACK_BUFFER,xe.byteLength,I.STREAM_READ),I.readPixels(L,q,z,H,j.convert(rt),j.convert(Ne),0),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),fe.bindFramebuffer(I.READ_FRAMEBUFFER,ke);let xt=I.fenceSync(I.SYNC_GPU_COMMANDS_COMPLETE,0);return I.flush(),await Md(I,xt,4),I.bindBuffer(I.PIXEL_PACK_BUFFER,At),I.getBufferSubData(I.PIXEL_PACK_BUFFER,0,xe),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),I.deleteBuffer(At),I.deleteSync(xt),xe}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(v,L=null,q=0){let z=Math.pow(2,-q),H=Math.floor(v.image.width*z),xe=Math.floor(v.image.height*z),Ie=L!==null?L.x:0,ye=L!==null?L.y:0;Fe.setTexture2D(v,0),fe.activeTexture(I.TEXTURE0),I.copyTexSubImage2D(I.TEXTURE_2D,q,0,0,Ie,ye,H,xe),fe.unbindTexture()},this.copyTextureToTexture=function(v,L,q=null,z=null,H=0,xe=0){let Ie,ye,Se,ke,We,rt,Ne,st,At,xt=v.isCompressedTexture?v.mipmaps[xe]:v.image;if(q!==null)Ie=q.max.x-q.min.x,ye=q.max.y-q.min.y,Se=q.isBox3?q.max.z-q.min.z:1,ke=q.min.x,We=q.min.y,rt=q.isBox3?q.min.z:0;else{let ot=Math.pow(2,-H);Ie=Math.floor(v.width*ot),ye=Math.floor(v.height*ot),v.isDataArrayTexture?Se=xt.depth:v.isData3DTexture?Se=Math.floor(xt.depth*ot):Se=1,ke=0,We=0,rt=0}z!==null?(Ne=z.x,st=z.y,At=z.z):(Ne=0,st=0,At=0);let mt=j.convert(L.format),Ht=j.convert(L.type),Pe;L.isData3DTexture?(Fe.setTexture3D(L,0),Pe=I.TEXTURE_3D):L.isDataArrayTexture||L.isCompressedArrayTexture?(Fe.setTexture2DArray(L,0),Pe=I.TEXTURE_2D_ARRAY):(Fe.setTexture2D(L,0),Pe=I.TEXTURE_2D),fe.activeTexture(I.TEXTURE0),fe.pixelStorei(I.UNPACK_FLIP_Y_WEBGL,L.flipY),fe.pixelStorei(I.UNPACK_PREMULTIPLY_ALPHA_WEBGL,L.premultiplyAlpha),fe.pixelStorei(I.UNPACK_ALIGNMENT,L.unpackAlignment);let Yt=fe.getParameter(I.UNPACK_ROW_LENGTH),ut=fe.getParameter(I.UNPACK_IMAGE_HEIGHT),Ri=fe.getParameter(I.UNPACK_SKIP_PIXELS),Vt=fe.getParameter(I.UNPACK_SKIP_ROWS),la=fe.getParameter(I.UNPACK_SKIP_IMAGES);fe.pixelStorei(I.UNPACK_ROW_LENGTH,xt.width),fe.pixelStorei(I.UNPACK_IMAGE_HEIGHT,xt.height),fe.pixelStorei(I.UNPACK_SKIP_PIXELS,ke),fe.pixelStorei(I.UNPACK_SKIP_ROWS,We),fe.pixelStorei(I.UNPACK_SKIP_IMAGES,rt);let mi=v.isDataArrayTexture||v.isData3DTexture,Ci=L.isDataArrayTexture||L.isData3DTexture;if(v.isDepthTexture){let ot=Be.get(v),Bt=Be.get(L),Sn=Be.get(ot.__renderTarget),Mt=Be.get(Bt.__renderTarget);fe.bindFramebuffer(I.READ_FRAMEBUFFER,Sn.__webglFramebuffer),fe.bindFramebuffer(I.DRAW_FRAMEBUFFER,Mt.__webglFramebuffer);for(let Lt=0;Lt<Se;Lt++)mi&&(I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,Be.get(v).__webglTexture,H,rt+Lt),I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,Be.get(L).__webglTexture,xe,At+Lt)),I.blitFramebuffer(ke,We,ke+Ie,We+ye,Ne,st,Ne+Ie,st+ye,I.DEPTH_BUFFER_BIT,I.NEAREST);fe.bindFramebuffer(I.READ_FRAMEBUFFER,null),fe.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else if(H!==0||v.isRenderTargetTexture||Be.has(v)){let ot=Be.get(v),Bt=Be.get(L);fe.bindFramebuffer(I.READ_FRAMEBUFFER,B),fe.bindFramebuffer(I.DRAW_FRAMEBUFFER,W);for(let Sn=0;Sn<Se;Sn++)mi?I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,ot.__webglTexture,H,rt+Sn):I.framebufferTexture2D(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,ot.__webglTexture,H),Ci?I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,Bt.__webglTexture,xe,At+Sn):I.framebufferTexture2D(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,Bt.__webglTexture,xe),H!==0?I.blitFramebuffer(ke,We,ke+Ie,We+ye,Ne,st,Ne+Ie,st+ye,I.COLOR_BUFFER_BIT,I.NEAREST):Ci?I.copyTexSubImage3D(Pe,xe,Ne,st,At+Sn,ke,We,Ie,ye):I.copyTexSubImage2D(Pe,xe,Ne,st,ke,We,Ie,ye);fe.bindFramebuffer(I.READ_FRAMEBUFFER,null),fe.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else Ci?v.isDataTexture||v.isData3DTexture?I.texSubImage3D(Pe,xe,Ne,st,At,Ie,ye,Se,mt,Ht,xt.data):L.isCompressedArrayTexture?I.compressedTexSubImage3D(Pe,xe,Ne,st,At,xt.width,xt.height,Se,mt,xt.data):I.texSubImage3D(Pe,xe,Ne,st,At,Ie,ye,Se,mt,Ht,xt):v.isDataTexture?I.texSubImage2D(I.TEXTURE_2D,xe,Ne,st,Ie,ye,mt,Ht,xt.data):v.isCompressedTexture?I.compressedTexSubImage2D(I.TEXTURE_2D,xe,Ne,st,xt.width,xt.height,mt,xt.data):I.texSubImage2D(I.TEXTURE_2D,xe,Ne,st,Ie,ye,mt,Ht,xt);fe.pixelStorei(I.UNPACK_ROW_LENGTH,Yt),fe.pixelStorei(I.UNPACK_IMAGE_HEIGHT,ut),fe.pixelStorei(I.UNPACK_SKIP_PIXELS,Ri),fe.pixelStorei(I.UNPACK_SKIP_ROWS,Vt),fe.pixelStorei(I.UNPACK_SKIP_IMAGES,la),xe===0&&L.generateMipmaps===!0&&L.mipmapsAutoUpdate===!0&&I.generateMipmap(Pe),fe.unbindTexture()},this.initRenderTarget=function(v){Be.get(v).__webglFramebuffer===void 0&&Fe.setupRenderTarget(v)},this.initTexture=function(v){v.isCubeTexture?Fe.setTextureCube(v,0):v.isData3DTexture?Fe.setTexture3D(v,0):v.isDataArrayTexture||v.isCompressedArrayTexture?Fe.setTexture2DArray(v,0):Fe.setTexture2D(v,0),fe.unbindTexture()},this.resetState=function(){Z=0,G=0,ne=null,fe.reset(),ae.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return pn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=tt._getDrawingBufferColorSpace(e),t.unpackColorSpace=tt._getUnpackColorSpace()}};var Jx=new Float64Array(1),sS=new Int32Array(Jx.buffer);function iu(s,e){if(e===Lc)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),s;if(e===Bs||e===ta){let t=s.getIndex();if(t===null){let r=[],a=s.getAttribute("position");if(a!==void 0){for(let o=0;o<a.count;o++)r.push(o);s.setIndex(r),t=s.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),s}let n=t.count-2,i=[];if(e===Bs)for(let r=1;r<=n;r++)i.push(t.getX(0)),i.push(t.getX(r)),i.push(t.getX(r+1));else for(let r=0;r<n;r++)r%2===0?(i.push(t.getX(r)),i.push(t.getX(r+1)),i.push(t.getX(r+2))):(i.push(t.getX(r+2)),i.push(t.getX(r+1)),i.push(t.getX(r)));return i.length/3!==n&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles."),s.setIndex(i),s.clearGroups(),s}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",e),s}function uf(s){let e=new Map,t=new Map,n=s.clone();return hf(s,n,function(i,r){e.set(r,i),t.set(i,r)}),n.traverse(function(i){if(!i.isSkinnedMesh)return;let r=i,a=e.get(i),o=a.skeleton.bones;r.skeleton=a.skeleton.clone(),r.bindMatrix.copy(a.bindMatrix),r.skeleton.bones=o.map(function(l){return t.get(l)}),r.bind(r.skeleton,r.bindMatrix)}),n}function hf(s,e,t){t(s,e);for(let n=0;n<s.children.length;n++)hf(s.children[n],e.children[n],t)}var pl=class extends Vn{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(t){return new uu(t)}),this.register(function(t){return new hu(t)}),this.register(function(t){return new du(t)}),this.register(function(t){return new Mu(t)}),this.register(function(t){return new Su(t)}),this.register(function(t){return new bu(t)}),this.register(function(t){return new pu(t)}),this.register(function(t){return new mu(t)}),this.register(function(t){return new gu(t)}),this.register(function(t){return new _u(t)}),this.register(function(t){return new cu(t)}),this.register(function(t){return new xu(t)}),this.register(function(t){return new fu(t)}),this.register(function(t){return new vu(t)}),this.register(function(t){return new yu(t)}),this.register(function(t){return new ou(t)}),this.register(function(t){return new ml(t,nt.EXT_MESHOPT_COMPRESSION)}),this.register(function(t){return new ml(t,nt.KHR_MESHOPT_COMPRESSION)}),this.register(function(t){return new Tu(t)})}load(e,t,n,i){let r=this,a;if(this.resourcePath!=="")a=this.resourcePath;else if(this.path!==""){let c=di.extractUrlBase(e);a=di.resolveURL(c,this.path)}else a=di.extractUrlBase(e);this.manager.itemStart(e);let o=function(c){i?i(c):console.error(c),r.manager.itemError(e),r.manager.itemEnd(e)},l=new Ps(this.manager);l.setPriority(this.priority),l.setCache(this.cache),l.setPath(this.path),l.setResponseType("arraybuffer"),l.setRequestHeader(this.requestHeader),l.setWithCredentials(this.withCredentials),l.load(e,function(c){try{r.parse(c,a,function(u){t(u),r.manager.itemEnd(e)},o)}catch(u){o(u)}},n,o)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,i){let r,a={},o={},l=new TextDecoder;if(typeof e=="string")r=JSON.parse(e);else if(e instanceof ArrayBuffer)if(l.decode(new Uint8Array(e,0,4))===gf){try{a[nt.KHR_BINARY_GLTF]=new Au(e)}catch(h){i&&i(h);return}r=JSON.parse(a[nt.KHR_BINARY_GLTF].content)}else r=JSON.parse(l.decode(e));else r=e;if(r.asset===void 0||r.asset.version[0]<2){i&&i(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let c=new Lu(r,{path:t||this.resourcePath||"",crossOrigin:this.crossOrigin,priority:this.priority,cache:this.cache,withCredentials:this.withCredentials,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});c.fileLoader.setRequestHeader(this.requestHeader);for(let u=0;u<this.pluginCallbacks.length;u++){let h=this.pluginCallbacks[u](c);h.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),o[h.name]=h,a[h.name]=!0}if(r.extensionsUsed)for(let u=0;u<r.extensionsUsed.length;++u){let h=r.extensionsUsed[u],d=r.extensionsRequired||[];switch(h){case nt.KHR_MATERIALS_UNLIT:a[h]=new lu;break;case nt.KHR_DRACO_MESH_COMPRESSION:a[h]=new wu(r,this.dracoLoader);break;case nt.KHR_TEXTURE_TRANSFORM:a[h]=new Eu;break;case nt.KHR_MESH_QUANTIZATION:a[h]=new Ru;break;default:d.indexOf(h)>=0&&o[h]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+h+'".')}}c.setExtensions(a),c.setPlugins(o),c.parse(n,i)}parseAsync(e,t){let n=this;return new Promise(function(i,r){n.parse(e,t,i,r)})}};function $x(){let s={};return{get:function(e){return s[e]},add:function(e,t){s[e]=t},remove:function(e){delete s[e]},removeAll:function(){s={}}}}function Tt(s,e,t){let n=s.json.materials[e];return n.extensions&&n.extensions[t]?n.extensions[t]:null}var nt={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DIFFUSE_ROUGHNESS:"KHR_materials_diffuse_roughness",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",KHR_MESHOPT_COMPRESSION:"KHR_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},ou=class{constructor(e){this.parser=e,this.name=nt.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,i=t.length;n<i;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n="light:"+e,i=t.cache.get(n);if(i)return i;let r=t.json,l=((r.extensions&&r.extensions[this.name]||{}).lights||[])[e],c,u=new Ge(16777215);l.color!==void 0&&u.setRGB(l.color[0],l.color[1],l.color[2],Zt);let h=l.range!==void 0?l.range:0;switch(l.type){case"directional":c=new Vi(u),c.target.position.set(0,0,-1),c.add(c.target);break;case"point":c=new Vr(u),c.distance=h;break;case"spot":c=new Hr(u),c.distance=h,l.spot=l.spot||{},l.spot.innerConeAngle=l.spot.innerConeAngle!==void 0?l.spot.innerConeAngle:0,l.spot.outerConeAngle=l.spot.outerConeAngle!==void 0?l.spot.outerConeAngle:Math.PI/4,c.angle=l.spot.outerConeAngle,c.penumbra=1-l.spot.innerConeAngle/l.spot.outerConeAngle,c.target.position.set(0,0,-1),c.add(c.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+l.type)}return c.position.set(0,0,0),Jn(c,l),l.intensity!==void 0&&(c.intensity=l.intensity),c.name=t.createUniqueName(l.name||"light_"+e),i=Promise.resolve(c),t.cache.add(n,i),i}getDependency(e,t){if(e==="light")return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],o=(r.extensions&&r.extensions[this.name]||{}).light;return o===void 0?null:this._loadLight(o).then(function(l){return n._getNodeRef(t.cache,o,l)})}},lu=class{constructor(){this.name=nt.KHR_MATERIALS_UNLIT}getMaterialType(){return gn}extendParams(e,t,n){let i=[];e.color=new Ge(1,1,1),e.opacity=1;let r=t.pbrMetallicRoughness;if(r){if(Array.isArray(r.baseColorFactor)){let a=r.baseColorFactor;e.color.setRGB(a[0],a[1],a[2],Zt),e.opacity=a[3]}r.baseColorTexture!==void 0&&i.push(n.assignTexture(e,"map",r.baseColorTexture,Rt))}return Promise.all(i)}},cu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);return n===null||n.emissiveStrength!==void 0&&(t.emissiveIntensity=n.emissiveStrength),Promise.resolve()}},uu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];if(n.clearcoatFactor!==void 0&&(t.clearcoat=n.clearcoatFactor),n.clearcoatTexture!==void 0&&i.push(this.parser.assignTexture(t,"clearcoatMap",n.clearcoatTexture)),n.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=n.clearcoatRoughnessFactor),n.clearcoatRoughnessTexture!==void 0&&i.push(this.parser.assignTexture(t,"clearcoatRoughnessMap",n.clearcoatRoughnessTexture)),n.clearcoatNormalTexture!==void 0&&(i.push(this.parser.assignTexture(t,"clearcoatNormalMap",n.clearcoatNormalTexture)),n.clearcoatNormalTexture.scale!==void 0)){let r=n.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new le(r,r)}return Promise.all(i)}},hu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_DIFFUSE_ROUGHNESS}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return t.diffuseRoughness=n.diffuseRoughnessFactor!==void 0?n.diffuseRoughnessFactor:0,n.diffuseRoughnessTexture!==void 0&&i.push(this.parser.assignTexture(t,"diffuseRoughnessMap",n.diffuseRoughnessTexture)),Promise.all(i)}},du=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_DISPERSION}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);return n===null||(t.dispersion=n.dispersion!==void 0?n.dispersion:0),Promise.resolve()}},fu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return n.iridescenceFactor!==void 0&&(t.iridescence=n.iridescenceFactor),n.iridescenceTexture!==void 0&&i.push(this.parser.assignTexture(t,"iridescenceMap",n.iridescenceTexture)),n.iridescenceIor!==void 0&&(t.iridescenceIOR=n.iridescenceIor),n.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessMinimum=n.iridescenceThicknessMinimum),n.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessMaximum=n.iridescenceThicknessMaximum),n.iridescenceThicknessTexture!==void 0&&i.push(this.parser.assignTexture(t,"iridescenceThicknessMap",n.iridescenceThicknessTexture)),Promise.all(i)}},pu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_SHEEN}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];if(t.sheenColor=new Ge(0,0,0),t.sheenRoughness=0,t.sheen=1,n.sheenColorFactor!==void 0){let r=n.sheenColorFactor;t.sheenColor.setRGB(r[0],r[1],r[2],Zt)}return n.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=n.sheenRoughnessFactor),n.sheenColorTexture!==void 0&&i.push(this.parser.assignTexture(t,"sheenColorMap",n.sheenColorTexture,Rt)),n.sheenRoughnessTexture!==void 0&&i.push(this.parser.assignTexture(t,"sheenRoughnessMap",n.sheenRoughnessTexture)),Promise.all(i)}},mu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return n.transmissionFactor!==void 0&&(t.transmission=n.transmissionFactor),n.transmissionTexture!==void 0&&i.push(this.parser.assignTexture(t,"transmissionMap",n.transmissionTexture)),Promise.all(i)}},gu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_VOLUME}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];t.thickness=n.thicknessFactor!==void 0?n.thicknessFactor:0,n.thicknessTexture!==void 0&&i.push(this.parser.assignTexture(t,"thicknessMap",n.thicknessTexture)),t.attenuationDistance=n.attenuationDistance||1/0;let r=n.attenuationColor||[1,1,1];return t.attenuationColor=new Ge().setRGB(r[0],r[1],r[2],Zt),Promise.all(i)}},_u=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_IOR}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);return n===null||(t.ior=n.ior!==void 0?n.ior:1.5,t.ior===0&&(t.ior=1e3)),Promise.resolve()}},xu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_SPECULAR}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];t.specularIntensity=n.specularFactor!==void 0?n.specularFactor:1,n.specularTexture!==void 0&&i.push(this.parser.assignTexture(t,"specularIntensityMap",n.specularTexture));let r=n.specularColorFactor||[1,1,1];return t.specularColor=new Ge().setRGB(r[0],r[1],r[2],Zt),n.specularColorTexture!==void 0&&i.push(this.parser.assignTexture(t,"specularColorMap",n.specularColorTexture,Rt)),Promise.all(i)}},yu=class{constructor(e){this.parser=e,this.name=nt.EXT_MATERIALS_BUMP}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return t.bumpScale=n.bumpFactor!==void 0?n.bumpFactor:1,n.bumpTexture!==void 0&&i.push(this.parser.assignTexture(t,"bumpMap",n.bumpTexture)),Promise.all(i)}},vu=class{constructor(e){this.parser=e,this.name=nt.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){return Tt(this.parser,e,this.name)!==null?$t:null}extendMaterialParams(e,t){let n=Tt(this.parser,e,this.name);if(n===null)return Promise.resolve();let i=[];return n.anisotropyStrength!==void 0&&(t.anisotropy=n.anisotropyStrength),n.anisotropyRotation!==void 0&&(t.anisotropyRotation=n.anisotropyRotation),n.anisotropyTexture!==void 0&&i.push(this.parser.assignTexture(t,"anisotropyMap",n.anisotropyTexture)),Promise.all(i)}},Mu=class{constructor(e){this.parser=e,this.name=nt.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,i=n.textures[e];if(!i.extensions||!i.extensions[this.name])return null;let r=i.extensions[this.name],a=t.options.ktx2Loader;if(!a){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return t.loadTextureImage(e,r.source,a)}},Su=class{constructor(e){this.parser=e,this.name=nt.EXT_TEXTURE_WEBP}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let a=r.extensions[t],o=i.images[a.source],l=n.textureLoader;if(o.uri){let c=n.options.manager.getHandler(o.uri);c!==null&&(l=c)}return n.loadTextureImage(e,a.source,l)}},bu=class{constructor(e){this.parser=e,this.name=nt.EXT_TEXTURE_AVIF}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let a=r.extensions[t],o=i.images[a.source],l=n.textureLoader;if(o.uri){let c=n.options.manager.getHandler(o.uri);c!==null&&(l=c)}return n.loadTextureImage(e,a.source,l)}},ml=class{constructor(e,t){this.name=t,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let i=n.extensions[this.name],r=this.parser.getDependency("buffer",i.buffer),a=this.parser.options.meshoptDecoder;if(!a||!a.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return r.then(function(o){let l=i.byteOffset||0,c=i.byteLength||0,u=i.count,h=i.byteStride,d=new Uint8Array(o,l,c);return a.decodeGltfBufferAsync?a.decodeGltfBufferAsync(u,h,d,i.mode,i.filter).then(function(f){return f.buffer}):a.ready.then(function(){let f=new ArrayBuffer(u*h);return a.decodeGltfBuffer(new Uint8Array(f),u,h,d,i.mode,i.filter),f})})}else return null}},Tu=class{constructor(e){this.name=nt.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let i=t.meshes[n.mesh];for(let c of i.primitives)if(c.mode!==vn.TRIANGLES&&c.mode!==vn.TRIANGLE_STRIP&&c.mode!==vn.TRIANGLE_FAN&&c.mode!==void 0)return null;let a=n.extensions[this.name].attributes,o=[],l={};for(let c in a)o.push(this.parser.getDependency("accessor",a[c]).then(u=>(l[c]=u,l[c])));return o.length<1?null:(o.push(this.parser.createNodeMesh(e)),Promise.all(o).then(c=>{let u=c.pop(),h=u.isGroup?u.children:[u],d=c[0].count,f=[];for(let g of h){let x=new Ye,p=new N,m=new Pt,b=new N(1,1,1),E=new gr(g.geometry,g.material,d);for(let A=0;A<d;A++)l.TRANSLATION&&p.fromBufferAttribute(l.TRANSLATION,A),l.ROTATION&&m.fromBufferAttribute(l.ROTATION,A),l.SCALE&&b.fromBufferAttribute(l.SCALE,A),E.setMatrixAt(A,x.compose(p,m,b));let S=null;for(let A in l)if(A==="_COLOR_0"){let M=l[A];E.instanceColor=new ai(M.array,M.itemSize,M.normalized)}else if(A!=="TRANSLATION"&&A!=="ROTATION"&&A!=="SCALE"){if(S===null){let _=E.geometry;S=new Ct,S.name=_.name;for(let T in _.attributes)S.setAttribute(T,_.attributes[T]);for(let T in _.morphAttributes)S.morphAttributes[T]=_.morphAttributes[T];_.index!==null&&S.setIndex(_.index),S.morphTargetsRelative=_.morphTargetsRelative;for(let T of _.groups)S.addGroup(T.start,T.count,T.materialIndex);_.boundingBox!==null&&(S.boundingBox=_.boundingBox.clone()),_.boundingSphere!==null&&(S.boundingSphere=_.boundingSphere.clone()),S.drawRange.start=_.drawRange.start,S.drawRange.count=_.drawRange.count,S.userData=Object.assign({},_.userData),E.geometry=S}let M=l[A];S.setAttribute(A,new ai(M.array,M.itemSize,M.normalized))}Et.prototype.copy.call(E,g),this.parser.assignFinalMaterial(E),f.push(E)}return u.isGroup?(u.clear(),u.add(...f),u):f[0]}))}},gf="glTF",aa=12,df={JSON:1313821514,BIN:5130562},Au=class{constructor(e){this.name=nt.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,aa),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==gf)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let i=this.header.length-aa,r=new DataView(e,aa),a=0;for(;a<i;){let o=r.getUint32(a,!0);a+=4;let l=r.getUint32(a,!0);if(a+=4,l===df.JSON){let c=new Uint8Array(e,aa+a,o);this.content=n.decode(c)}else if(l===df.BIN){let c=aa+a;this.body=e.slice(c,c+o)}a+=o}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},wu=class{constructor(e,t){if(!t)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=nt.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,i=this.dracoLoader,r=e.extensions[this.name].bufferView,a=e.extensions[this.name].attributes,o={},l={},c={};for(let u in a){let h=Iu[u]||u.toLowerCase();o[h]=a[u]}for(let u in e.attributes){let h=Iu[u]||u.toLowerCase();if(a[u]!==void 0){let d=n.accessors[e.attributes[u]],f=Hs[d.componentType];c[h]=f.name,l[h]=d.normalized===!0}}return t.getDependency("bufferView",r).then(function(u){return new Promise(function(h,d){i.decodeDracoFile(u,function(f){for(let g in f.attributes){let x=f.attributes[g],p=l[g];p!==void 0&&(x.normalized=p)}h(f)},o,c,Zt,d)})})}},Eu=class{constructor(){this.name=nt.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){if((t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0)return e;if(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),t.rotation!==void 0){let n=Math.cos(e.rotation),i=Math.sin(e.rotation);e.matrix.set(e.repeat.x*n,e.repeat.y*i,e.offset.x,-e.repeat.x*i,e.repeat.y*n,e.offset.y,0,0,1),e.matrixAutoUpdate=!1}return e.needsUpdate=!0,e}},Ru=class{constructor(){this.name=nt.KHR_MESH_QUANTIZATION}},gl=class extends Hn{constructor(e,t,n,i){super(e,t,n,i)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i*3+i;for(let a=0;a!==i;a++)t[a]=n[r+a];return t}interpolate_(e,t,n,i){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=o*2,c=o*3,u=i-t,h=(n-t)/u,d=h*h,f=d*h,g=e*c,x=g-c,p=-2*f+3*d,m=f-d,b=1-p,E=m-d+h;for(let S=0;S!==o;S++){let A=a[x+S+o],M=a[x+S+l]*u,_=a[g+S+o],T=a[g+S]*u;r[S]=b*A+E*M+p*_+m*T}return r}},jx=new Pt,Cu=class extends gl{interpolate_(e,t,n,i){let r=super.interpolate_(e,t,n,i);return jx.fromArray(r).normalize().toArray(r),r}},vn={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},Hs={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},ff={9728:yt,9729:Dt,9984:Fs,9985:yo,9986:Kr,9987:qn},pf={33071:fn,33648:ds,10497:Bn},su={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},Iu={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},Ei={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},Qx={CUBICSPLINE:void 0,LINEAR:Fi,STEP:Ui},ru={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function ey(s){return s.DefaultMaterial===void 0&&(s.DefaultMaterial=new _n({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:Wn})),s.DefaultMaterial}function Zi(s,e,t){for(let n in t.extensions)s[n]===void 0&&(e.userData.gltfExtensions=e.userData.gltfExtensions||{},e.userData.gltfExtensions[n]=t.extensions[n])}function Jn(s,e){e.extras!==void 0&&(typeof e.extras=="object"?Object.assign(s.userData,e.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+e.extras))}function ty(s,e,t){let n=!1,i=!1,r=!1;for(let c=0,u=e.length;c<u;c++){let h=e[c];if(h.POSITION!==void 0&&(n=!0),h.NORMAL!==void 0&&(i=!0),h.COLOR_0!==void 0&&(r=!0),n&&i&&r)break}if(!n&&!i&&!r)return Promise.resolve(s);let a=[],o=[],l=[];for(let c=0,u=e.length;c<u;c++){let h=e[c];if(n){let d=h.POSITION!==void 0?t.getDependency("accessor",h.POSITION):s.attributes.position;a.push(d)}if(i){let d=h.NORMAL!==void 0?t.getDependency("accessor",h.NORMAL):s.attributes.normal;o.push(d)}if(r){let d=h.COLOR_0!==void 0?t.getDependency("accessor",h.COLOR_0):s.attributes.color;l.push(d)}}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(l)]).then(function(c){let u=c[0],h=c[1],d=c[2];return n&&(s.morphAttributes.position=u),i&&(s.morphAttributes.normal=h),r&&(s.morphAttributes.color=d),s.morphTargetsRelative=!0,s})}function ny(s,e){if(s.updateMorphTargets(),e.weights!==void 0)for(let t=0,n=e.weights.length;t<n;t++)s.morphTargetInfluences[t]=e.weights[t];if(e.extras&&Array.isArray(e.extras.targetNames)){let t=e.extras.targetNames;if(s.morphTargetInfluences.length===t.length){s.morphTargetDictionary={};for(let n=0,i=t.length;n<i;n++)s.morphTargetDictionary[t[n]]=n}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function iy(s){let e,t=s.extensions&&s.extensions[nt.KHR_DRACO_MESH_COMPRESSION];if(t?e="draco:"+t.bufferView+":"+t.indices+":"+au(t.attributes):e=s.indices+":"+au(s.attributes)+":"+s.mode,s.targets!==void 0)for(let n=0,i=s.targets.length;n<i;n++)e+=":"+au(s.targets[n]);return e}function au(s){let e="",t=Object.keys(s).sort();for(let n=0,i=t.length;n<i;n++)e+=t[n]+":"+s[t[n]]+";";return e}function Pu(s){switch(s){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function sy(s){return s.search(/\.jpe?g($|\?)/i)>0||s.search(/^data\:image\/jpeg/)===0?"image/jpeg":s.search(/\.webp($|\?)/i)>0||s.search(/^data\:image\/webp/)===0?"image/webp":s.search(/\.ktx2($|\?)/i)>0||s.search(/^data\:image\/ktx2/)===0?"image/ktx2":"image/png"}var ry=new Ye,Lu=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new $x,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed=new Map;let n=!1,i=-1,r=!1,a=-1;if(typeof navigator<"u"&&typeof navigator.userAgent<"u"){let o=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(o)===!0;let l=o.match(/Version\/(\d+)/);i=n&&l?parseInt(l[1],10):-1,r=o.indexOf("Firefox")>-1,a=r?o.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>"u"||n&&i<17||r&&a<98?(this.textureLoader=new zr(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)):(this.textureLoader=new Wr(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setWithCredentials(this.options.withCredentials),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new Ps(this.options.manager),this.fileLoader.setPriority(this.options.priority),this.fileLoader.setCache(this.options.cache),this.fileLoader.setResponseType("arraybuffer"),(this.options.withCredentials||this.options.crossOrigin==="use-credentials")&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,i=this.json,r=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(a){return a._markDefs&&a._markDefs()}),Promise.all(this._invokeAll(function(a){return a.beforeRoot&&a.beforeRoot()})).then(function(){return Promise.all([n.getDependencies("scene"),n.getDependencies("animation"),n.getDependencies("camera")])}).then(function(a){let o={scene:a[0][i.scene||0],scenes:a[0],animations:a[1],cameras:a[2],asset:i.asset,parser:n,userData:{}};return Zi(r,o,i),Jn(o,i),Promise.all(n._invokeAll(function(l){return l.afterRoot&&l.afterRoot(o)})).then(function(){for(let l of o.scenes)l.updateMatrixWorld();e(o)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let i=0,r=t.length;i<r;i++){let a=t[i].joints;for(let o=0,l=a.length;o<l;o++)e[a[o]].isBone=!0}for(let i=0,r=e.length;i<r;i++){let a=e[i];a.mesh!==void 0&&(this._addNodeRef(this.meshCache,a.mesh),a.skin!==void 0&&(n[a.mesh].isSkinnedMesh=!0)),a.camera!==void 0&&this._addNodeRef(this.cameraCache,a.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let i=n.clone(),r=(a,o)=>{let l=this.associations.get(a);l!=null&&this.associations.set(o,l);for(let[c,u]of a.children.entries())r(u,o.children[c])};return r(n,i),i.name+="_instance_"+e.uses[t]++,i}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let i=e(t[n]);if(i)return i}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let i=0;i<t.length;i++){let r=e(t[i]);r&&n.push(r)}return n}getDependency(e,t){let n=e+":"+t,i=this.cache.get(n);if(!i){switch(e){case"scene":i=this.loadScene(t);break;case"node":i=this._invokeOne(function(r){return r.loadNode&&r.loadNode(t)});break;case"mesh":i=this._invokeOne(function(r){return r.loadMesh&&r.loadMesh(t)});break;case"accessor":i=this.loadAccessor(t);break;case"bufferView":i=this._invokeOne(function(r){return r.loadBufferView&&r.loadBufferView(t)});break;case"buffer":i=this.loadBuffer(t);break;case"material":i=this._invokeOne(function(r){return r.loadMaterial&&r.loadMaterial(t)});break;case"texture":i=this._invokeOne(function(r){return r.loadTexture&&r.loadTexture(t)});break;case"skin":i=this.loadSkin(t);break;case"animation":i=this._invokeOne(function(r){return r.loadAnimation&&r.loadAnimation(t)});break;case"camera":i=this.loadCamera(t);break;default:if(i=this._invokeOne(function(r){return r!=this&&r.getDependency&&r.getDependency(e,t)}),!i)throw new Error("Unknown type: "+e);break}this.cache.add(n,i)}return i}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,i=this.json[e+(e==="mesh"?"es":"s")]||[];t=Promise.all(i.map(function(r,a){return n.getDependency(e,a)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+t.type+" buffer type is not supported.");if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[nt.KHR_BINARY_GLTF].body);let i=this.options;return new Promise(function(r,a){n.load(di.resolveURL(t.uri,i.path),r,void 0,function(){a(new Error('THREE.GLTFLoader: Failed to load buffer "'+t.uri+'".'))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency("buffer",t.buffer).then(function(n){let i=t.byteLength||0,r=t.byteOffset||0;return n.slice(r,r+i)})}loadAccessor(e){let t=this,n=this.json,i=this.json.accessors[e];if(i.bufferView===void 0&&i.sparse===void 0){let a=su[i.type],o=Hs[i.componentType],l=i.normalized===!0,c=new o(i.count*a);return Promise.resolve(new kt(c,a,l))}let r=[];return i.bufferView!==void 0?r.push(this.getDependency("bufferView",i.bufferView)):r.push(null),i.sparse!==void 0&&(r.push(this.getDependency("bufferView",i.sparse.indices.bufferView)),r.push(this.getDependency("bufferView",i.sparse.values.bufferView))),Promise.all(r).then(function(a){let o=a[0],l=su[i.type],c=Hs[i.componentType],u=c.BYTES_PER_ELEMENT,h=u*l,d=i.byteOffset||0,f=i.bufferView!==void 0?n.bufferViews[i.bufferView].byteStride:void 0,g=i.normalized===!0,x,p;if(f&&f!==h){let m=Math.floor(d/f),b="InterleavedBuffer:"+i.bufferView+":"+i.componentType+":"+m+":"+i.count,E=t.cache.get(b);E||(x=new c(o,m*f,i.count*f/u),E=new Ms(x,f/u),t.cache.add(b,E)),p=new Ss(E,l,d%f/u,g)}else o===null?x=new c(i.count*l):x=new c(o,d,i.count*l),p=new kt(x,l,g);if(i.sparse!==void 0){let m=su.SCALAR,b=Hs[i.sparse.indices.componentType],E=i.sparse.indices.byteOffset||0,S=i.sparse.values.byteOffset||0,A=new b(a[1],E,i.sparse.count*m),M=new c(a[2],S,i.sparse.count*l);o!==null&&(p=new kt(p.array.slice(),p.itemSize,p.normalized)),p.normalized=!1;for(let _=0,T=A.length;_<T;_++){let D=A[_];if(p.setX(D,M[_*l]),l>=2&&p.setY(D,M[_*l+1]),l>=3&&p.setZ(D,M[_*l+2]),l>=4&&p.setW(D,M[_*l+3]),l>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}p.normalized=g}return p})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,a=t.images[r],o=this.textureLoader;if(a.uri){let l=n.manager.getHandler(a.uri);l!==null&&(o=l)}return this.loadTextureImage(e,r,o)}loadTextureImage(e,t,n){let i=this,r=this.json,a=r.textures[e],o=r.images[t],l=(o.uri||o.bufferView)+":"+a.sampler;if(this.textureCache[l])return this.textureCache[l];let c=this.loadImageSource(t,n).then(function(u){u.flipY=!1,u.name=a.name||o.name||"",u.name===""&&typeof o.uri=="string"&&o.uri.startsWith("data:image/")===!1&&(u.name=o.uri);let d=(r.samplers||{})[a.sampler]||{};return u.magFilter=ff[d.magFilter]||Dt,u.minFilter=ff[d.minFilter]||qn,u.wrapS=pf[d.wrapS]||Bn,u.wrapT=pf[d.wrapT]||Bn,u.generateMipmaps=!u.isCompressedTexture&&u.minFilter!==yt&&u.minFilter!==Dt,i.associations.set(u,{textures:e}),u}).catch(function(){return null});return this.textureCache[l]=c,c}loadImageSource(e,t){let n=this,i=this.json,r=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(d=>d.clone());let a=i.images[e],o=self.URL||self.webkitURL,l=a.uri||"",c=!1,u;if(t.isKTX2Loader===!0&&a.bufferView!==void 0)u=n.getDependency("bufferView",a.bufferView).then(function(d){return new Promise(function(f,g){t.parse(d,f,g)})});else{if(a.bufferView!==void 0)l=n.getDependency("bufferView",a.bufferView).then(function(d){c=!0;let f=new Blob([d],{type:a.mimeType});return l=o.createObjectURL(f),l});else if(a.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+e+" is missing URI and bufferView");u=Promise.resolve(l).then(function(d){return new Promise(function(f,g){let x=f;t.isImageBitmapLoader===!0&&(x=function(p){let m=new Ut(p);m.needsUpdate=!0,f(m)}),t.load(di.resolveURL(d,r.path),x,void 0,g)})})}let h=u.then(function(d){return c===!0&&o.revokeObjectURL(l),Jn(d,a),d.userData.mimeType=a.mimeType||sy(a.uri),d}).catch(function(d){throw console.error("THREE.GLTFLoader: Couldn't load texture",l),d});return this.sourceCache[e]=h,h}assignTexture(e,t,n,i){let r=this;return this.getDependency("texture",n.index).then(function(a){if(!a)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(a=a.clone(),a.channel=n.texCoord),r.extensions[nt.KHR_TEXTURE_TRANSFORM]){let o=n.extensions!==void 0?n.extensions[nt.KHR_TEXTURE_TRANSFORM]:void 0;if(o){let l=r.associations.get(a);a=r.extensions[nt.KHR_TEXTURE_TRANSFORM].extendTexture(a,o),r.associations.set(a,l)}}return i!==void 0&&(a.colorSpace=i),e[t]=a,a})}assignFinalMaterial(e){let t=e.geometry,n=e.material,i=t.attributes.tangent===void 0,r=t.attributes.color!==void 0,a=t.attributes.normal===void 0;if(e.isPoints){let o="PointsMaterial:"+n.uuid,l=this.cache.get(o);l||(l=new ws,nn.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,l.sizeAttenuation=!1,this.cache.add(o,l)),n=l}else if(e.isLine){let o="LineBasicMaterial:"+n.uuid,l=this.cache.get(o);l||(l=new As,nn.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,this.cache.add(o,l)),n=l}if(i||r||a){let o="ClonedMaterial:"+n.uuid+":";i&&(o+="derivative-tangents:"),r&&(o+="vertex-colors:"),a&&(o+="flat-shading:");let l=this.cache.get(o);l||(l=n.clone(),r&&(l.vertexColors=!0),a&&(l.flatShading=!0),i&&(l.normalScale&&(l.normalScale.y*=-1),l.clearcoatNormalScale&&(l.clearcoatNormalScale.y*=-1)),this.cache.add(o,l),this.associations.set(l,this.associations.get(n))),n=l}e.material=n}getMaterialType(){return _n}loadMaterial(e){let t=this,n=this.json,i=this.extensions,r=n.materials[e],a,o={},l=r.extensions||{},c=[];if(l[nt.KHR_MATERIALS_UNLIT]){let h=i[nt.KHR_MATERIALS_UNLIT];a=h.getMaterialType(),c.push(h.extendParams(o,r,t))}else{let h=r.pbrMetallicRoughness||{};if(o.color=new Ge(1,1,1),o.opacity=1,Array.isArray(h.baseColorFactor)){let d=h.baseColorFactor;o.color.setRGB(d[0],d[1],d[2],Zt),o.opacity=d[3]}h.baseColorTexture!==void 0&&c.push(t.assignTexture(o,"map",h.baseColorTexture,Rt)),o.metalness=h.metallicFactor!==void 0?h.metallicFactor:1,o.roughness=h.roughnessFactor!==void 0?h.roughnessFactor:1,h.metallicRoughnessTexture!==void 0&&(c.push(t.assignTexture(o,"metalnessMap",h.metallicRoughnessTexture)),c.push(t.assignTexture(o,"roughnessMap",h.metallicRoughnessTexture))),a=this._invokeOne(function(d){return d.getMaterialType&&d.getMaterialType(e)}),c.push(Promise.all(this._invokeAll(function(d){return d.extendMaterialParams&&d.extendMaterialParams(e,o)})))}r.doubleSided===!0&&(o.side=xn);let u=r.alphaMode||ru.OPAQUE;if(u===ru.BLEND?(o.transparent=!0,o.depthWrite=!1):(o.transparent=!1,u===ru.MASK&&(o.alphaTest=r.alphaCutoff!==void 0?r.alphaCutoff:.5)),r.normalTexture!==void 0&&a!==gn&&(c.push(t.assignTexture(o,"normalMap",r.normalTexture)),o.normalScale=new le(1,1),r.normalTexture.scale!==void 0)){let h=r.normalTexture.scale;o.normalScale.set(h,h)}if(r.occlusionTexture!==void 0&&a!==gn&&(c.push(t.assignTexture(o,"aoMap",r.occlusionTexture)),r.occlusionTexture.strength!==void 0&&(o.aoMapIntensity=r.occlusionTexture.strength)),r.emissiveFactor!==void 0&&a!==gn){let h=r.emissiveFactor;o.emissive=new Ge().setRGB(h[0],h[1],h[2],Zt)}return r.emissiveTexture!==void 0&&a!==gn&&c.push(t.assignTexture(o,"emissiveMap",r.emissiveTexture,Rt)),Promise.all(c).then(function(){let h=new a(o);return r.name&&(h.name=r.name),Jn(h,r),t.associations.set(h,{materials:e}),r.extensions&&Zi(i,h,r),h})}createUniqueName(e){let t=gt.sanitizeNodeName(e||"");if(this.nodeNamesUsed.has(t)){let n=this.nodeNamesUsed.get(t)+1;return this.nodeNamesUsed.set(t,n),t+"_"+n}else return this.nodeNamesUsed.set(t,0),t}loadGeometries(e){let t=this,n=this.extensions,i=this.primitiveCache;function r(o){return n[nt.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(o,t).then(function(l){return mf(l,o,t)})}let a=[];for(let o=0,l=e.length;o<l;o++){let c=e[o],u=iy(c),h=i[u];if(h)a.push(h.promise);else{let d;c.extensions&&c.extensions[nt.KHR_DRACO_MESH_COMPRESSION]?d=r(c):d=mf(new Ct,c,t),c.mode===vn.TRIANGLE_STRIP?d=d.then(f=>iu(f,ta)):c.mode===vn.TRIANGLE_FAN&&(d=d.then(f=>iu(f,Bs))),i[u]={primitive:c,promise:d},a.push(d)}}return Promise.all(a)}loadMesh(e){let t=this,n=this.json,i=this.extensions,r=n.meshes[e],a=r.primitives,o=[];for(let l=0,c=a.length;l<c;l++){let u=a[l].material===void 0?ey(this.cache):this.getDependency("material",a[l].material);o.push(u)}return o.push(t.loadGeometries(a)),Promise.all(o).then(async function(l){let c=l.slice(0,l.length-1),u=l[l.length-1],h=[];for(let f=0,g=u.length;f<g;f++){let x=u[f],p=a[f],m,b=c[f];if(p.mode===vn.TRIANGLES||p.mode===vn.TRIANGLE_STRIP||p.mode===vn.TRIANGLE_FAN||p.mode===void 0){let E=r.isSkinnedMesh===!0,S=x.hasAttribute("skinIndex")&&x.hasAttribute("skinWeight");E&&S===!1&&console.warn("THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled."),m=E&&S?new pr(x,b):new zt(x,b),m.isSkinnedMesh===!0&&m.normalizeSkinWeights()}else if(p.mode===vn.LINES)m=new _r(x,b);else if(p.mode===vn.LINE_STRIP)m=new Bi(x,b);else if(p.mode===vn.LINE_LOOP)m=new xr(x,b);else if(p.mode===vn.POINTS)m=new yr(x,b);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+p.mode);Object.keys(m.geometry.morphAttributes).length>0&&ny(m,r),m.name=t.createUniqueName(r.name||"mesh_"+e),Jn(m,r),p.extensions&&Zi(i,m,p),t.assignFinalMaterial(m),h.push(m)}for(let f=0,g=h.length;f<g;f++)t.associations.set(h[f],{meshes:e,primitives:f});if(h.length===1)return r.extensions&&Zi(i,h[0],r),h[0];let d=new wt;r.extensions&&Zi(i,d,r),t.associations.set(d,{meshes:e});for(let f=0,g=h.length;f<g;f++)d.add(h[f]);return d})}loadCamera(e){let t,n=this.json.cameras[e],i=n[n.type];if(!i){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return n.type==="perspective"?t=new Nt(rl.radToDeg(i.yfov),i.aspectRatio||1,i.znear||1,i.zfar||2e6):n.type==="orthographic"&&(t=new Hi(-i.xmag,i.xmag,i.ymag,-i.ymag,i.znear,i.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),Jn(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let i=0,r=t.joints.length;i<r;i++)n.push(this._loadNodeShallow(t.joints[i]));return t.inverseBindMatrices!==void 0?n.push(this.getDependency("accessor",t.inverseBindMatrices)):n.push(null),Promise.all(n).then(function(i){let r=i.pop(),a=i,o=[],l=[];for(let c=0,u=a.length;c<u;c++){let h=a[c];if(h){o.push(h);let d=new Ye;r!==null&&d.fromArray(r.array,c*16),l.push(d)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',t.joints[c])}return new mr(o,l)})}loadAnimation(e){let t=this.json,n=this,i=t.animations[e],r=i.name?i.name:"animation_"+e,a=[],o=[],l=[],c=[],u=[];for(let h=0,d=i.channels.length;h<d;h++){let f=i.channels[h],g=i.samplers[f.sampler],x=f.target,p=x.node,m=i.parameters!==void 0?i.parameters[g.input]:g.input,b=i.parameters!==void 0?i.parameters[g.output]:g.output;x.node!==void 0&&(a.push(this.getDependency("node",p)),o.push(this.getDependency("accessor",m)),l.push(this.getDependency("accessor",b)),c.push(g),u.push(x))}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(l),Promise.all(c),Promise.all(u)]).then(function(h){let d=h[0],f=h[1],g=h[2],x=h[3],p=h[4],m=[];for(let E=0,S=d.length;E<S;E++){let A=d[E],M=f[E],_=g[E],T=x[E],D=p[E];if(A===void 0)continue;A.updateMatrix&&A.updateMatrix();let C=n._createAnimationTracks(A,M,_,T,D);if(C)for(let F=0;F<C.length;F++)m.push(C[F])}let b=new Br(r,void 0,m);return Jn(b,i),b})}createNodeMesh(e){let t=this.json,n=this,i=t.nodes[e];return i.mesh===void 0?null:n.getDependency("mesh",i.mesh).then(function(r){let a=n._getNodeRef(n.meshCache,i.mesh,r);return i.weights!==void 0&&a.traverse(function(o){if(o.isMesh)for(let l=0,c=i.weights.length;l<c;l++)o.morphTargetInfluences[l]=i.weights[l]}),a})}loadNode(e){let t=this.json,n=this,i=t.nodes[e],r=n._loadNodeShallow(e),a=[],o=i.children||[];for(let c=0,u=o.length;c<u;c++)a.push(n.getDependency("node",o[c]));let l=i.skin===void 0?Promise.resolve(null):n.getDependency("skin",i.skin);return Promise.all([r,Promise.all(a),l]).then(function(c){let u=c[0],h=c[1],d=c[2];d!==null&&u.traverse(function(f){f.isSkinnedMesh&&f.bind(d,ry)});for(let f=0,g=h.length;f<g;f++)u.add(h[f]);if(u.userData.pivot!==void 0&&h.length>0){let f=u.userData.pivot,g=h[0];u.pivot=new N().fromArray(f),u.position.x-=f[0],u.position.y-=f[1],u.position.z-=f[2],g.position.set(0,0,0),delete u.userData.pivot}return u})}_loadNodeShallow(e){let t=this.json,n=this.extensions,i=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let r=t.nodes[e],a=r.name?i.createUniqueName(r.name):"",o=[],l=i._invokeOne(function(c){return c.createNodeMesh&&c.createNodeMesh(e)});return l&&o.push(l),r.camera!==void 0&&o.push(i.getDependency("camera",r.camera).then(function(c){return i._getNodeRef(i.cameraCache,r.camera,c)})),i._invokeAll(function(c){return c.createNodeAttachment&&c.createNodeAttachment(e)}).forEach(function(c){o.push(c)}),this.nodeCache[e]=Promise.all(o).then(function(c){let u;if(r.isBone===!0?u=new bs:c.length>1?u=new wt:c.length===1?u=c[0]:u=new Et,u!==c[0])for(let h=0,d=c.length;h<d;h++)u.add(c[h]);if(r.name&&(u.userData.name=r.name,u.name=a),Jn(u,r),r.extensions&&Zi(n,u,r),r.matrix!==void 0){let h=new Ye;h.fromArray(r.matrix),u.applyMatrix4(h)}else r.translation!==void 0&&u.position.fromArray(r.translation),r.rotation!==void 0&&u.quaternion.fromArray(r.rotation),r.scale!==void 0&&u.scale.fromArray(r.scale);if(!i.associations.has(u))i.associations.set(u,{});else if(r.mesh!==void 0&&i.meshCache.refs[r.mesh]>1){let h=i.associations.get(u);i.associations.set(u,{...h})}return i.associations.get(u).nodes=e,u}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],i=this,r=new wt;n.name&&(r.name=i.createUniqueName(n.name)),Jn(r,n),n.extensions&&Zi(t,r,n);let a=n.nodes||[],o=[];for(let l=0,c=a.length;l<c;l++)o.push(i.getDependency("node",a[l]));return Promise.all(o).then(function(l){for(let u=0,h=l.length;u<h;u++){let d=l[u];d.parent!==null?r.add(uf(d)):r.add(d)}let c=u=>{let h=new Map;for(let[d,f]of i.associations)(d instanceof nn||d instanceof Ut)&&h.set(d,f);return u.traverse(d=>{let f=i.associations.get(d);f!=null&&h.set(d,f)}),h};return i.associations=c(r),r})}_createAnimationTracks(e,t,n,i,r){let a=[],o=e.name?e.name:e.uuid,l=[];function c(f){f.morphTargetInfluences&&l.push(f.name?f.name:f.uuid)}Ei[r.path]===Ei.weights?(c(e),e.isGroup&&e.children.forEach(c)):l.push(o);let u;switch(Ei[r.path]){case Ei.weights:u=ci;break;case Ei.rotation:u=ui;break;case Ei.translation:case Ei.scale:u=Ti;break;default:n.itemSize===1?u=ci:u=Ti;break}let h=i.interpolation!==void 0?Qx[i.interpolation]:Fi,d=this._getArrayFromAccessor(n);for(let f=0,g=l.length;f<g;f++){let x=new u(l[f]+"."+Ei[r.path],t.array,d,h);i.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(x),a.push(x)}return a}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let n=Pu(t.constructor),i=new Float32Array(t.length);for(let r=0,a=t.length;r<a;r++)i[r]=t[r]*n;t=i}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(n){let i=this instanceof ui?Cu:gl;return new i(this.times,this.values,this.getValueSize()/3,n)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function ay(s,e,t){let n=e.attributes,i=new un;if(n.POSITION!==void 0){let o=t.json.accessors[n.POSITION],l=o.min,c=o.max;if(l!==void 0&&c!==void 0){if(i.set(new N(l[0],l[1],l[2]),new N(c[0],c[1],c[2])),o.normalized){let u=Pu(Hs[o.componentType]);i.min.multiplyScalar(u),i.max.multiplyScalar(u)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let r=e.targets;if(r!==void 0){let o=new N,l=new N;for(let c=0,u=r.length;c<u;c++){let h=r[c];if(h.POSITION!==void 0){let d=t.json.accessors[h.POSITION],f=d.min,g=d.max;if(f!==void 0&&g!==void 0){if(l.setX(Math.max(Math.abs(f[0]),Math.abs(g[0]))),l.setY(Math.max(Math.abs(f[1]),Math.abs(g[1]))),l.setZ(Math.max(Math.abs(f[2]),Math.abs(g[2]))),d.normalized){let x=Pu(Hs[d.componentType]);l.multiplyScalar(x)}o.max(l)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}i.expandByVector(o)}s.boundingBox=i;let a=new tn;i.getCenter(a.center),a.radius=i.min.distanceTo(i.max)/2,s.boundingSphere=a}function mf(s,e,t){let n=e.attributes,i=[];function r(a,o){return t.getDependency("accessor",a).then(function(l){s.setAttribute(o,l)})}for(let a in n){let o=Iu[a]||a.toLowerCase();o in s.attributes||i.push(r(n[a],o))}if(e.indices!==void 0&&!s.index){let a=t.getDependency("accessor",e.indices).then(function(o){s.setIndex(o)});i.push(a)}return tt.workingColorSpace!==Zt&&"COLOR_0"in n&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${tt.workingColorSpace}" not supported.`),Jn(s,e),ay(s,e,t),Promise.all(i).then(function(){return e.targets!==void 0?ty(s,e.targets,t):s})}var _f="Z2xURgIAAAA0bwEAXB4AAEpTT057ImFzc2V0Ijp7ImdlbmVyYXRvciI6Iktocm9ub3MgZ2xURiBCbGVuZGVyIEkvTyB2My4zLjMyIiwidmVyc2lvbiI6IjIuMCJ9LCJzY2VuZSI6MCwic2NlbmVzIjpbeyJuYW1lIjoiU2NlbmUiLCJub2RlcyI6WzI2XX1dLCJub2RlcyI6W3sibmFtZSI6IndyaXN0Iiwicm90YXRpb24iOlstMC41MDAwMDAwNTk2MDQ2NDQ4LC0wLjQ5OTk5OTk3MDE5NzY3NzYsLTAuNSwwLjVdLCJ0cmFuc2xhdGlvbiI6WzAuMDM5MTI2MDgzMjU0ODE0MTUsMC4wNTU3NzU0NzEwMzE2NjU4LDAuMDA5MTU3MTY2ODE2Mjk0MTkzXX0seyJuYW1lIjoidGh1bWItbWV0YWNhcnBhbCIsInJvdGF0aW9uIjpbLTAuNDY0MzMwMDc3MTcxMzI1NywwLjE1ODI1NzI5MDcyMDkzOTY0LC0wLjIwOTM2NTIxODg3Nzc5MjM2LDAuODQ1ODgzMjUwMjM2NTExMl0sInNjYWxlIjpbMSwwLjk5OTk5OTk0MDM5NTM1NTIsMV0sInRyYW5zbGF0aW9uIjpbMC4wMTk5NjgzNjQzODc3NTA2MjYsMC4wMTk4MTcwNDQ5NTg0NzIyNTIsLTAuMDE4ODcxMzMzNDUwMDc4OTY0XX0seyJuYW1lIjoidGh1bWItcGhhbGFueC1wcm94aW1hbCIsInJvdGF0aW9uIjpbLTAuNDE4MjY3MTMwODUxNzQ1NiwwLjAzNTE5NDQ2MDMwMjU5MTMyNCwtMC4yNTU5NDQ5NjcyNjk4OTc0NiwwLjg3MDgwNzg4NjEyMzY1NzJdLCJ0cmFuc2xhdGlvbiI6WzAuMDA0ODE4NDMzODk1NzA3MTMsLTAuMDAzNDQzMTc5NjUyMDk0ODQxLC0wLjAzNTc5ODU1NzEwMjY4MDIwNl19LHsibmFtZSI6InRodW1iLXBoYWxhbngtZGlzdGFsIiwicm90YXRpb24iOlstMC4zNDQ5NzE4MzU2MTMyNTA3MywwLjEwODc0ODA0MTA5MzM0OTQ2LC0wLjIwODU4MjE5MjY1OTM3ODA1LDAuOTA4NjU5MzM4OTUxMTEwOF0sInNjYWxlIjpbMSwxLjAwMDAwMDExOTIwOTI4OTYsMV0sInRyYW5zbGF0aW9uIjpbLTAuMDA0NTg1NzU1OTg4OTU1NDk4LC0wLjAyNzM0NzgwODcwMzc4MDE3NCwtMC4wNTc3NTUzNjU5Njc3NTA1NV19LHsibmFtZSI6InRodW1iLXRpcCIsInJvdGF0aW9uIjpbLTAuMzQzNDg1ODkxODE5MDAwMjQsMC4xMTQxNjYzMTkzNzAyNjk3OCwtMC4yMTQ4MzE5NDgyODAzMzQ0NywwLjkwNzEwMDIwMDY1MzA3NjJdLCJ0cmFuc2xhdGlvbiI6Wy0wLjAwOTc4NjAwMDQ3NTI4NzQzNywtMC4wMzU5MDI1NTk3NTcyMzI2NjYsLTAuMDY4NzQxNDU1Njc0MTcxNDVdfSx7Im5hbWUiOiJpbmRleC1maW5nZXItbWV0YWNhcnBhbCIsInJvdGF0aW9uIjpbLTAuNDgwMjExNzA0OTY5NDA2MTMsLTAuNDU0ODU5MDc3OTMwNDUwNDQsLTAuNTIxOTQ1NzE0OTUwNTYxNSwwLjUzODU4Mzg3NDcwMjQ1MzZdLCJzY2FsZSI6WzAuOTk5OTk5OTQwMzk1MzU1MiwwLjk5OTk5OTk0MDM5NTM1NTIsMC45OTk5OTk5NDAzOTUzNTUyXSwidHJhbnNsYXRpb24iOlswLjAzMjA2MjI1NDg0NjA5NjA0LDAuMDI2NTYyNzI5ODUwNDExNDE1LC0wLjAwMTAwNTU4MjUxMTQyNTAxODNdfSx7Im5hbWUiOiJpbmRleC1maW5nZXItcGhhbGFueC1wcm94aW1hbCIsInJvdGF0aW9uIjpbLTAuNTQyNTc5NTkxMjc0MjYxNSwtMC40NjM2OTUwNzkwODgyMTEwNiwtMC41MDI5MzA1ODE1Njk2NzE2LDAuNDg3NDk4ODc5NDMyNjc4Ml0sInRyYW5zbGF0aW9uIjpbMC4wMzE4MDk2MjQyODQ1MDU4NDQsLTAuMDMyNzczMjYzNzUyNDYwNDgsLTAuMDE0MzkzNTA5MzY1NjE4MjI5XX0seyJuYW1lIjoiaW5kZXgtZmluZ2VyLXBoYWxhbngtaW50ZXJtZWRpYXRlIiwicm90YXRpb24iOlstMC41MzcyNzIwMzYwNzU1OTIsLTAuNDg2OTU1NTgzMDk1NTUwNTQsLTAuNTA3NjIwMTU1ODExMzA5OCwwLjQ2NTMzMzE5MzU0MDU3MzFdLCJ0cmFuc2xhdGlvbiI6WzAuMDI4NTc1NjEwMzY5NDQzODkzLC0wLjA3Nzk3OTA1MDU3NjY4Njg2LC0wLjAxMjg2NDc1ODI2MDU0ODExNV19LHsibmFtZSI6ImluZGV4LWZpbmdlci1waGFsYW54LWRpc3RhbCIsInJvdGF0aW9uIjpbLTAuNTA3NTk2NTUyMzcxOTc4OCwtMC41NDIyODYwMzgzOTg3NDI3LC0wLjQ2MzEzMDU2MzQ5NzU0MzMzLDAuNDgzNTA5Nzc4OTc2NDQwNDNdLCJzY2FsZSI6WzAuOTk5OTk5OTQwMzk1MzU1MiwxLDAuOTk5OTk5OTQwMzk1MzU1Ml0sInRyYW5zbGF0aW9uIjpbMC4wMjYzNTcwNDUzOTcxNjI0MzcsLTAuMTAyMTQ0NTg0MDU5NzE1MjcsLTAuMDExNTM0NDU3MDk0OTY3MzY1XX0seyJuYW1lIjoiaW5kZXgtZmluZ2VyLXRpcCIsInJvdGF0aW9uIjpbLTAuNTEyNTEyMzg1ODQ1MTg0MywtMC41NDc3MDUzNTIzMDYzNjYsLTAuNDU4MDM1MTQxMjI5NjI5NSwwLjQ3NzAyNTk1NTkxNTQ1MTA1XSwic2NhbGUiOlsxLjAwMDAwMDExOTIwOTI4OTYsMSwxXSwidHJhbnNsYXRpb24iOlswLjAyNjk2NjkyOTQzNTcyOTk4LC0wLjExMzY0MTk5MjIxMTM0MTg2LC0wLjAxMDI2Nzg2MjExODc4MDYxM119LHsibmFtZSI6Im1pZGRsZS1maW5nZXItbWV0YWNhcnBhbCIsInJvdGF0aW9uIjpbLTAuNDYyMjYwMjE2NDc0NTMzMSwtMC41MTM2MzUwMzkzMjk1Mjg4LC0wLjU0MTc3NTU4NDIyMDg4NjIsMC40Nzg1MTIxMDgzMjU5NTgyNV0sInNjYWxlIjpbMSwxLjAwMDAwMDExOTIwOTI4OTYsMC45OTk5OTk5NDAzOTUzNTUyXSwidHJhbnNsYXRpb24iOlswLjAzMzA3MTk3MjQyOTc1MjM1LDAuMDI2NjY5MTIwNDE2MDQ1MTksMC4wMDU3Mjk3MzY3NjAyNTg2NzVdfSx7Im5hbWUiOiJtaWRkbGUtZmluZ2VyLXBoYWxhbngtcHJveGltYWwiLCJyb3RhdGlvbiI6Wy0wLjU0NTIxMjA5MDAxNTQxMTQsLTAuNTAxNDk1OTU3Mzc0NTcyOCwtMC41MDUxNjQ5ODA4ODgzNjY3LDAuNDQyNzc5ODk4NjQzNDkzNjVdLCJzY2FsZSI6WzAuOTk5OTk5OTQwMzk1MzU1MiwxLDAuOTk5OTk5OTQwMzk1MzU1Ml0sInRyYW5zbGF0aW9uIjpbMC4wMzY1ODI5MjQ0MjU2MDE5NiwtMC4wMzU4NzExNDgxMDk0MzYwMzUsMC4wMDc0MzEyNjQwMzU0MDM3Mjg1XX0seyJuYW1lIjoibWlkZGxlLWZpbmdlci1waGFsYW54LWludGVybWVkaWF0ZSIsInJvdGF0aW9uIjpbLTAuNTQ3NzM3NTk4NDE5MTg5NSwtMC41MTg2MTQ4ODgxOTEyMjMxLC0wLjQ5NjAxMzc5MDM2OTAzMzgsMC40MzAxMDc1MDQxMjk0MDk4XSwic2NhbGUiOlsxLDEsMC45OTk5OTk5NDAzOTUzNTUyXSwidHJhbnNsYXRpb24iOlswLjAzMjEwNDY0ODY0OTY5MjUzNSwtMC4wODIzMzk5OTQ2MDkzNTU5MywwLjAxMTc5NzQ2NDQ1MjY4MzkyNl19LHsibmFtZSI6Im1pZGRsZS1maW5nZXItcGhhbGFueC1kaXN0YWwiLCJyb3RhdGlvbiI6Wy0wLjQ4NDE0NTYxMTUyNDU4MTksLTAuNTc4NjUzNDU0NzgwNTc4NiwtMC40NjQwNzM2ODc3OTE4MjQzNCwwLjQ2NDExMDg4MTA5MDE2NDJdLCJzY2FsZSI6WzEuMDAwMDAwMTE5MjA5Mjg5NiwxLDFdLCJ0cmFuc2xhdGlvbiI6WzAuMDI5MzMzMzA4MzM5MTE4OTU4LC0wLjEwOTU4MDE0NDI4NjE1NTcsMC4wMTQ4NDMwOTk3NTA1Nzg0MDNdfSx7Im5hbWUiOiJtaWRkbGUtZmluZ2VyLXRpcCIsInJvdGF0aW9uIjpbLTAuNDgwNDEwODczODg5OTIzMSwtMC41NzY0MzM1OTg5OTUyMDg3LC0wLjQ2ODk3MTc4ODg4MzIwOTIzLDAuNDY1ODI3NDY1MDU3MzczMDVdLCJzY2FsZSI6WzEsMC45OTk5OTk5NDAzOTUzNTUyLDFdLCJ0cmFuc2xhdGlvbiI6WzAuMDMwMzYyNjc0OTY2NDU0NTA2LC0wLjEyMTYzMjIxODM2MDkwMDg4LDAuMDE2NDU5NTQ2OTgzMjQyMDM1XX0seyJuYW1lIjoicmluZy1maW5nZXItbWV0YWNhcnBhbCIsInJvdGF0aW9uIjpbLTAuNDcwNzE2OTUzMjc3NTg3OSwtMC41ODU0NDA2MzU2ODExNTIzLC0wLjUzMDY4Mzk5NDI5MzIxMjksMC4zOTI1MDQwMDY2MjQyMjE4XSwic2NhbGUiOlswLjk5OTk5OTc2MTU4MTQyMDksMC45OTk5OTk4MjExODYwNjU3LDFdLCJ0cmFuc2xhdGlvbiI6WzAuMDMzMDcxOTcyNDI5NzUyMzUsMC4wMjg3ODQ5NDM3NDQ1NDAyMTUsMC4wMTcyNTQ2OTE1NzA5OTcyMzhdfSx7Im5hbWUiOiJyaW5nLWZpbmdlci1waGFsYW54LXByb3hpbWFsIiwicm90YXRpb24iOlstMC41NTQ1MDA2OTkwNDMyNzM5LC0wLjU1Mzc5NDM4NDAwMjY4NTUsLTAuNDg4MDY2MjU2MDQ2Mjk1MTcsMC4zODQyMjk0MjE2MTU2MDA2XSwidHJhbnNsYXRpb24iOlswLjAzMjU5Njc3ODEyNDU3MDg1LC0wLjAyODkxODMxNjU4NzgwNTc0OCwwLjAyNjYyMjQxMDg2MzYzNzkyNF19LHsibmFtZSI6InJpbmctZmluZ2VyLXBoYWxhbngtaW50ZXJtZWRpYXRlIiwicm90YXRpb24iOlstMC41NDU5OTMyNjg0ODk4Mzc2LC0wLjU3ODYzMTIyMjI0ODA3NzQsLTAuNDkxMjgyMjg0MjU5Nzk2MTQsMC4zNTQ1Njg2OTAwNjE1NjkyXSwic2NhbGUiOlswLjk5OTk5OTk0MDM5NTM1NTIsMSwwLjk5OTk5OTg4MDc5MDcxMDRdLCJ0cmFuc2xhdGlvbiI6WzAuMDI4MjQxMjczMDE1NzM3NTM0LC0wLjA3MDUzODk3NTI5ODQwNDcsMC4wMzU5MTgyNjkzMDY0MjEyOF19LHsibmFtZSI6InJpbmctZmluZ2VyLXBoYWxhbngtZGlzdGFsIiwicm90YXRpb24iOlstMC41MTIyMzk0NTYxNzY3NTc4LC0wLjU3NjU3NDIwNjM1MjIzMzksLTAuNTAzMTE4ODcyNjQyNTE3MSwwLjM4OTkyODY2ODczNzQxMTVdLCJzY2FsZSI6WzEsMS4wMDAwMDAxMTkyMDkyODk2LDFdLCJ0cmFuc2xhdGlvbiI6WzAuMDI0OTU3NDcwNTk1ODM2NjQsLTAuMDk2MTEyNDA3NzQzOTMwODIsMC4wNDIzNDkzNjA4ODMyMzU5M119LHsibmFtZSI6InJpbmctZmluZ2VyLXRpcCIsInJvdGF0aW9uIjpbLTAuNTEwNjY5MjMxNDE0Nzk0OSwtMC41NzcyNzA3NDYyMzEwNzkxLC0wLjUwNTc3MTEwMDUyMTA4NzYsMC4zODc1MTg5NDIzNTYxMDk2XSwic2NhbGUiOlswLjk5OTk5OTgyMTE4NjA2NTcsMC45OTk5OTk4ODA3OTA3MTA0LDFdLCJ0cmFuc2xhdGlvbiI6WzAuMDI0MTgzODU0NDYwNzE2MjQ4LC0wLjEwNzc5NjY1NDEwNTE4NjQ2LDAuMDQ0Njc5ODM1NDM4NzI4MzNdfSx7Im5hbWUiOiJwaW5reS1maW5nZXItbWV0YWNhcnBhbCIsInJvdGF0aW9uIjpbLTAuNDU5Mzc0OTM0NDM0ODkwNzUsLTAuNjQyOTY3NzYwNTYyODk2NywtMC41MzQ3NjY2NzQwNDE3NDgsMC4yOTkzMTg4MjAyMzgxMTM0XSwic2NhbGUiOlswLjk5OTk5OTc2MTU4MTQyMDksMC45OTk5OTk4MjExODYwNjU3LDAuOTk5OTk5OTQwMzk1MzU1Ml0sInRyYW5zbGF0aW9uIjpbMC4wMjk3MDYyNTA4NzYxODgyNzgsMC4wMjE3MDE5MTE0NjQzMzM1MzQsMC4wMzIxNTU3NDEwMDYxMzU5NF19LHsibmFtZSI6InBpbmt5LWZpbmdlci1waGFsYW54LXByb3hpbWFsIiwicm90YXRpb24iOlstMC41MTgwMjgxOTk2NzI2OTksLTAuNTgwNzMyNTgzOTk5NjMzOCwtMC41MjQ1MTgwNzI2MDUxMzMxLDAuMzQ1MzY1NDk0NDg5NjY5OF0sInNjYWxlIjpbMC45OTk5OTk4ODA3OTA3MTA0LDAuOTk5OTk5OTQwMzk1MzU1MiwwLjk5OTk5OTk0MDM5NTM1NTJdLCJ0cmFuc2xhdGlvbiI6WzAuMDI1NDM0OTAwMDc1MTk3MjIsLTAuMDE4MTIwMzY3MDc5OTczMjIsMC4wNDQyMTEyNjA5NzQ0MDcxOTZdfSx7Im5hbWUiOiJwaW5reS1maW5nZXItcGhhbGFueC1pbnRlcm1lZGlhdGUiLCJyb3RhdGlvbiI6Wy0wLjUxNTk2MjcxOTkxNzI5NzQsLTAuNjI2NDE4NTMwOTQxMDA5NSwtMC40OTk2MzgwNTA3OTQ2MDE0NCwwLjMwMjg5Mjk4Mjk1OTc0NzNdLCJzY2FsZSI6WzEuMDAwMDAwMTE5MjA5Mjg5NiwxLDAuOTk5OTk5OTQwMzk1MzU1Ml0sInRyYW5zbGF0aW9uIjpbMC4wMjEwMDg4Mzc5NjgxMTEwMzgsLTAuMDUxNjI3NDQyMjQwNzE1MDMsMC4wNTE1MjQ2MzkxMjk2Mzg2N119LHsibmFtZSI6InBpbmt5LWZpbmdlci1waGFsYW54LWRpc3RhbCIsInJvdGF0aW9uIjpbLTAuNDg0MzgxMjI4Njg1Mzc5MDMsLTAuNjIxMjEyOTU5Mjg5NTUwOCwtMC41MDk1OTYzNDc4MDg4Mzc5LDAuMzQ2MDkzNzczODQxODU3OV0sInRyYW5zbGF0aW9uIjpbMC4wMTgxNTQyMDk0Nzk2ODk1OTgsLTAuMDcwNjI3NzQxNTE1NjM2NDQsMC4wNTgxMTIwNjI1MTM4MjgyOF19LHsibmFtZSI6InBpbmt5LWZpbmdlci10aXAiLCJyb3RhdGlvbiI6Wy0wLjQ5ODEwNTI1Nzc0OTU1NzUsLTAuNjMxNTkzMDQ4NTcyNTQwMywtMC40OTYzMjM4ODM1MzM0Nzc4LDAuMzI2NTY0MDEzOTU3OTc3M10sInNjYWxlIjpbMSwwLjk5OTk5OTk0MDM5NTM1NTIsMV0sInRyYW5zbGF0aW9uIjpbMC4wMTczNjQ0MjkzMDk5NjQxOCwtMC4wODIxMzE0ODI2NjA3NzA0MiwwLjA2MTA4ODIxOTI4NTAxMTI5XX0seyJtZXNoIjowLCJuYW1lIjoicl9oYW5kTWVzaE5vZGUiLCJza2luIjowfSx7ImNoaWxkcmVuIjpbMjUsMCwxLDIsMyw0LDUsNiw3LDgsOSwxMCwxMSwxMiwxMywxNCwxNSwxNiwxNywxOCwxOSwyMCwyMSwyMiwyMywyNF0sIm5hbWUiOiJBcm1hdHVyZSJ9XSwibWF0ZXJpYWxzIjpbeyJuYW1lIjoibGFtYmVydDIiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JGYWN0b3IiOlswLjUsMC41LDAuNSwxXSwibWV0YWxsaWNGYWN0b3IiOjAsInJvdWdobmVzc0ZhY3RvciI6MC41NTI3ODY0MDk4NTQ4ODg5fX1dLCJtZXNoZXMiOlt7Im5hbWUiOiJNZXNoLjAwMSIsInByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIk5PUk1BTCI6MSwiVEVYQ09PUkRfMCI6MiwiSk9JTlRTXzAiOjMsIldFSUdIVFNfMCI6NH0sImluZGljZXMiOjUsIm1hdGVyaWFsIjowfV19XSwic2tpbnMiOlt7ImludmVyc2VCaW5kTWF0cmljZXMiOjYsImpvaW50cyI6WzAsMSwyLDMsNCw1LDYsNyw4LDksMTAsMTEsMTIsMTMsMTQsMTUsMTYsMTcsMTgsMTksMjAsMjEsMjIsMjMsMjRdLCJuYW1lIjoiQXJtYXR1cmUifV0sImFjY2Vzc29ycyI6W3siYnVmZmVyVmlldyI6MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjEzNjAsIm1heCI6WzAuMDU4MzgxNDM4MjU1MzEwMDYsMC4wNzgxMzMwNjE1MjgyMDU4NywwLjA2NzQzODY0NzE1MDk5MzM1XSwibWluIjpbLTAuMDE4NjQwNDMyNTA2Nzk5Njk4LC0wLjEzMzkwNzgyNDc1NDcxNDk3LC0wLjA3ODQ2NzMyNDM3NjEwNjI2XSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50IjoxMzYwLCJ0eXBlIjoiVkVDMyJ9LHsiYnVmZmVyVmlldyI6MiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjEzNjAsInR5cGUiOiJWRUMyIn0seyJidWZmZXJWaWV3IjozLCJjb21wb25lbnRUeXBlIjo1MTIxLCJjb3VudCI6MTM2MCwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50IjoxMzYwLCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NSwiY29tcG9uZW50VHlwZSI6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sJsvPjecQj4QPEg+R2Y3PgAWOz4DAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAgAAAwAAAAMCAAADAAAAAwIAAAMCAAADAgAAAwIAAAIDAAACAwAAAwAAAAMCAAADAAAAAwAAAAMCAAADAAAAAwIAAAMAAAADAAAAAwIAAAMCAAADAAAAAwAAAAMCAAADAAAAAwAAAAMCAAADAAAAAwIAAAMCAAADAAAAAgMBAAIDAAACAwAAAgMBAAIBAwACAwAAAgMAAAIDAQACAQMAAgMAAAIDAAACAQMAAgMAAAIBAwACAQMAAgMAAAIBAwACAwAAAgMBAAIDAAACAwEAAgMAAAMCAAADAgAAAgMAAAIDAAADAgAAAgMAAAIDAAADAgAAAgMAAAIDAAADAgAAAwIAAAIDAAADAgAAAgMAAAECBQABBQIAAQUCAAEFAgABBQIKAQUKAgEFCgABCgUAAAEAAAABCgAAAQAAAAEKDwABCgAAAQAAAAEAAAABAAAAAQAAAQUAAgEABQIBBQACAQAAABEAAAARAAAAEQAAABEAAAARAAAAEQAAABEQAAAREAAAERIAABESAAAREhAAERAAABESEAAREBIAEgAAABIAAAASAAAAEgAAABIAAAASAAAAERIAABESAAASEQAAERIAABIRAAAREgAAERIQABEQAAASAAAAEgAAABIAAAASAAAAEgAAABIAAAAREAAAERAAABEQAAAREAAAERAAABEQAAAREAAAERAAABIAAAASEQAAEgAAABIRAAASAAAAEgAAABIAAAASEQAAEgAAABIRAAASAAAAEhEAABIRAAASAAAAEhEAABIAAAAREAAAERAAABARCwAQEQAAERAAABARAAAREAAAERAAABARAAAQEQAAERAAABARAAAREAAAEBEAABEQAAAQEQsAERAAABARCwAREgAAEhEAABESAAAREgAAERIAABIRAAASEQAAERIAABESAAAREgAAERIAABESAAAREgAAERIAABIRAAASEQAAEhEAABESAAAREgAAERIAABESAAAREgAAFhcVABYXFQAWFRcAFhUXABYXFQAWFRcAFhcVABYXFQAWFwAAFhcAABYXAAAWFxUAFhcAABYXAAAWFxUAFwAAABcAAAAXAAAAFwAAABcAAAAXAAAAFxYAABcWAAAXFgAAFxYAABYXFQAWFRcAFhUXABcWAAAXAAAAFxYAABcAAAAXAAAAFwAAABcAAAAXAAAAFwAAABcAAAAXAAAAFwAAABYXFQAWFRcAFhUXABYVFwAXFgAAFxYAABcWAAAXAAAAFxYAABcAAAAXFgAAFxYAABcAAAAXFgAAFwAAABYVFwAWFRcAFhUXABYVFwAWFRcAFhUXABYVAAAWFRcAFhUXABYVAAAWFQAAFhUAABYVFwAWFRcAFhUAABYVAAAWFQAAFhUAABYVAAAWFxUAFhcAABcWAAAXFgAAFhcVABYXAAAXFgAAFhcAABcWAAAXFgAAFhcAABcWAAAXFgAAFxYAABYXAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIBwAACAcAAAgHAAAIBwAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAcAAAgHAAAIAAAACAAAAAgHAAAIBwAACAAAAAgAAAAIAAAACAcAAAgHAAAIAAAACAAAAAgHAAAIAAAABwYAAAcGAAAHBggABwYIAAcGCAAHBggABwYIAAcGCAAHBgAABwYIAAYLBQAGBQsABgsFBwYLBwUGCwUABgsFBwYLBQoGCwUABgsAAAYLBQcGBQcABgUHAAYFBwAGAAAABgUAAAYFBwAGBwALBgULAAYHAAAGBwAABwYAAAYHAAAHBgAABgcAAAcGAAAGBwAABwYAAAYHAAAGBwAABgcAAAcGAAAHCAYACAcAAAcIBgAIBwAACAcAAAgHAAAIBwAABwgGAAcIBgAIBwAABwgGAAgHAAAIBwAACAcAAAgHAAAIBwAACAcAAAgHAAAHCAAABwgAAAcIBgAGBwsABgcAAAYHCwAGBwAABgcLAAYHAAAGBwAABgcAAAYHAAAMCw0ADA0LAAwLDQAMCw0ADAsNAAwLDQANAAAADQAAAA0AAAANAAAADQAAAA0AAAAMDQsADAsNAAwNCwAMCw0ADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQwAAA0MAAANDAAADQwAAAwNAAAMDQAADA0AAAwNAAANAAAADQAAAA0MAAANAAAADQwAAA0AAAANAAAADQAAAA0AAAANAAAADQwAAA0MAAANAAAADQwAAAwLDQALDAAADAsAAAsMAAALDBAACwwQAAsMEAALDAAADQwAAA0MAAANDAAADA0AAAwNAAAMDQsADA0LAA0MAAANDAAADQwAAAoLAAAKCxAACgsQAAoLEAAKDwsQCg8LEAoLAAAKCwAACgAAAAoFAAAKAAAACgUAAA8QAAAPEAAADwoQCw8KEAsPFBAVDxQQFQ8QCwAPChALFA8QFRQPFRAUDxAVFA8QFRALDwoQCw8AEAsKDxALDwoGCwUKBgsFCgYLCgUGCwUKFRAUDxUQDxQQFQ8UEBUPFBALDxUQFRQPEAsPFQYFCwoGBQsKBgUAAAYFAAAGBQAABgULAAYFAAAGBQsABgULCgYLBQoGCwoFBgsKBQsGCgULBgoFCgsFBgUGCgsQCw8AEAsPABAPCwAQAAAAEAsRDxAPCgsKEAsPEBUPABAVDwAQABEAEBQRABUPFBAVEA8UFRAPFBUQFA8VDxQQDxUQFAEAAAABAAIAAQAAAAEAAAABAAAAAQAAAAEFAAABAAAAAQAKBQEACgUBAAoAAQAAAAEAAAABAAAAAAEKAAEAAAABAAAAAQAAAAEAAAACAwAAAAEAAAABAAAAAQAAAAEAAAsKEAYLChAGCwoGBQoLBQYKAQUQCgUBCwoFARAKBQELCg8BBQoPFAEKAQ8FCg8BFAoBDwUBCgUAAQoPBRQVEAAUFRAAFBUQABQVEAAUDxUQFBUPEA8UEBUUDxUQDxQQChQPFRAPChAUDwoQFAoPEAsKDxALCgsQDwoLBQYKCwUPDwoUEAoPEAEPChQQCg8QFQ8UChUPFAoVFA8VEBQPFRAUFQAAFA8VEBQVEAAUDxUQFAAAABQVAAAKDwEFCg8LEAoLDxADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAgAAAgEDAAIBAwACAwAAAgMAAAMCAAADAgAAAgMAAAMCAAACAwAAAwIAAAMCAAADAgAAAQAKBQEACg8BAAoPAQUCCgEFAgABBQIAAQUCAAIDAAACAwAABgULCgYLBQoLEAoPCxAKDwsKBhALCgYQEBUPFBAPCxUVEBQPFRQQABUUFgAVFBAAFRQAAAUGAQAFBgEABQYKCwUGCwABBQIAAQUAAgUBAgYFAQYCBQECBgUBAgYFAQIGBQECAAUBAgABBQIABQECAAUBAAAFAQIABQECBgUBBgAFBgEABQEGAAUBAgAFAQIABQECAAUBBgAFBgELBQEAAAUBAAADAgAAAwAAAAIDAQADAgAAAwIAAAIDAAADAgAAAQUKAgEKBQABCgAFAQAFCgMAAAADAAAAAwAAAAEKBQAFAQAAAAEAAAABAAABAAAAAAEAAAABAAAFAQAKAAUBCgABAAAFCgABBQAKAQAKAAAVFA8QFRQPEBQAAAAUAAAAFAAAABQAAAAUAAAAFBAVABQAAAAUEAAAFBUAABQVEAAVFBAAFRQQABUUDwAVFBYAFBUQABQVEAAUAAAAFAAAABQVAAAUFQAAFBUAABQVAAAUFQAAFAAAABQAAAAUAAAAAQoPAAEKDwAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAABQAABQAAAAUAA8BDxQKABQPAAEUAA8BABQBDwAKDwEUAAAAFAAAABQAAAAADwAAAAAAAAAPFAEADwEAAA8AAAAUDwAADwAAABQPAAAUAAAAFAAAFAAAAAAUAAAUAAAAABQAAAABAAAAAQAAAAEAAAAUDwEAFA8BFAAAABQAAAAUAA8AABQPABQAAAAUAA8BFAAAAA8UEBUPFBAVDwoQCw8KEAsKBQsGCgULAA8KEAsPChALDxQQFRQPEBUPCgAQDwoAAA8KABAPCgAAFA8AEBQPAAAUDxAAFA8AABAPCxUPEAsAEA8VAA8QFRQKCwYQCgULBgoAAAAKAAsACgAAAAoAAAAPCgAADwAKAA8AFAAPAAAACg8AAAoPAAsPCgAADxQAAA8AEAAPFAAADxQAEBQPAAAUDwAAFA8AABQADwAUDwAACgsQBgoLEA8LChAGCxAKDwoLEAYKDwsQBQoGCwUKAQYFCgEABQoBAAUBCgAFCgABBQoAAAUKCwAPEBUADxAUFRUUFgAVFBAWFRQWABUUAAAVFAAAFRQAABUUDwAVFBAAFRAUDxUQDxQVFBAPEAsPABALDwAQCxEPEAsRDxAVDwAQERUUEBELFRALDwAQCxEPEBUPFBUWEAAVFgAAFRYUABUWFAAVFhAAFRYQABUWEAAVFhAAFRAWDwYHCwAGBwsABgcLAAYHCwAGBwAABgcAAAYHAAAGBwAACwwQBgsGEAoLEA8ACxAAAAsMEAALDBAACxAAAAsQCgwLCgwACwwAAAsMCgYLDAAACwYFDAsMBgALDAYACwYKABAUEQACAQAAAgEUAAIBAAACAQAAAgEAAAIBAAACAQAAAgEAAAIBAAACAQUAAgEAAAIBAAACAQUAAgEAAAsQAAALEAAACxAPBgsGChALBgoACwYFDAsKBhALBgoQCwYKDAsGCgALEAAACxAPDAsQAAALChAGDAsAAAwLAAAMCwAACwwAAAsMAAALDAAADA0LAAwNAAAMDQsADA0AAAwNCwAMDQAADAsAAAwLAAAMCwAADAsAAAsMAAALDAAADAsAAAwLDQALDAAADAsAAAsMAAAMDQAADA0AAAwNAAAMDQsACwwAAAsMAAALDAAACwwAAAsMAAALDAAACwwAAAYHCwAHCAYABwgGAAcIBgAHCAYABwgGAAcIBgAHBggABwgGAAcGCAAHBggABwYIABARFQAQEQsAEBEVABARAAAQERUAEBEAABARCwAQEQsAEBELAAwNCwAMDQsADA0LABEQAAAVFgAAFRYAABUWAAAVFgAAFRYAABUWAAAVFhAAFRYQABUWEAAUDxAAFAAPAAAPFAAUDxUQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAA8AAAAUAAAAFAAAAAAAAAAPAAAAAAAAAQIFAAECAAABAgUAAgEAAAIBBQACAQUAAgEFAAIBBQACAQAAAQIUAAECAAACAQAAAQIAAAIBAAABAgAAAgEAAAECAAACAQAAAgEAAAECAAABAgAAAQIFAAECABQBAAIAAQACAAEAAgABAAIAAQACAAEFAgABAgUAAgEFAAIBBQACAQUAAgEFAAECBQABBQIAAQIFAAIBBQAUFRAAFBUQABQVEAAUFRAAFBUQABQVDxAUFRAPFA8VEA8QFBUUFRAPDxAVFA8QChUQDwsVCg8QCxAPCgsKCxAPCgsQDwsKEA8LChAPFBUQABQPAAEUDwAAFA8BAA8UCgEKDwUBCgUPAQoFCwEKBQsPCgULBgoPCxAFBgEABQYBAAUGAQAREBIAERIQABIRAAAREhAAEhEAABIAAAAREAAAERAAABIAAAASEQAAERAAABARCwASEQAAFhcVABcWAAAXAAAAFhcVABYXFQAWFxUAFhUXABcAAAAXFgAAFhUXABYVAAAXFgAAFxYAAAgHAAAIBwAACAcAAAgAAAAHCAYABwgGAAcGCAAIAAAABgUHAAcGCAAGBwAABwgAAAgHAAAIBwAACAcAAAwNCwAMCw0ADQwAAA0MAAAMDQsADQAAAA0MAAAMCw0ADAsNAAsMBgALDAAADA0AAAwNAAANDAAADQwAAA8UEBUKDwsQCgULABQPEBUQCw8KEAsKDxALDwABAgUAFAAAABQVAAABAgAAAQACABUUEAAGBQoABgUKAQUBBgIFAQIGBQEGAAUBAgAFAQIABQECBgECBQABAAIFABQAAAAUAAAAAAAAABQAAAAAAAAUAAAAFAAAABQPEBUPChALFRAPFBUQFA8VFhQAFRYQAAYHAAALBgoFCwwAAAYHAAAHBggABwgGAAAAAAAAAAAAAAAAAAAAAAABAAAAFBUAABQVEAAFAQIABQECABUUEA8VFBAAEA8LFRAPFRQVEBQPEAsKDwsKBgULChAGCwoQDwsKBgUQCw8KCxAKDxALCg8FBgEABQYLABQVEAAUFQAADwoQCw8KEAsPFBUQFA8VEAoFCwYFCgYLCg8LEAoLEAYPEAsVDxAVFBQVDxAFBgoLBgULCgYFCwoGBQsKBgUKCwYFCgsGCwUKBQEGAgUBCgIFAQIKBQEKAgUGCwoFBgoLBgULCgUGCgsFBgoLBQYKCwYFCwoGBQsKBQEKBgUBCgYFBgECBQYBAAUBBgoFCgEGBQoGAQUGCgEFBgEKBQYBAgUBBgIBBQIKAgMAAAIDAAACAQUAAgEFAAEACgABAgAAAAAAAAAAAAAAFAAAFAAPARQAAAAAAAAAAAAAAAECAAABAgUAEBELABUWEAAFBgoABQYKCwoFAAAPFAAABQYKCwUKBgsFCgYLBQoLBgsGCgULBgoFCwYKBQsFCgYFCgsGBQoGCwUKBgsFCgEGBQoBBgUBCgIBBQoCAQUCCgECBQAFAQIABQYBAAAAAAAPCgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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awCLAHUAcwCMAIwAcwCNAHMAbwCNAI0AbwCOAG8AbgCOAI4AbgCPAIMAkABuAG4AkACPAGoAigBtAG0AigCRAJIAkwCUAJQAkwCVAJMAkgCWAJYAkgCXAJgAmQCaAJoAmQCbAJoAmwCcAJwAmwCdAJ4AnwCgAKAAnwChAJ4AmQCfAJ8AmQCYAKIAowCkAKQAowClAKYApwCjAKMApwClAKgAqQCqAKoAqQCrAKwArQCpAKkArQCrAK4ArwCsAKwArwCtALAAsQCuAK4AsQCvALIAogCzALMAogCkAIcAoQCGAIYAoQCfAJwAiQCaAJoAiQCIAJ8AmACGAIYAmACEAJoAiACYAJgAiACEAHYAkgB3AHcAkgCUAJIAdgCXAJcAdgB6AIEAtACAAIAAtAC1AHEAcgC2ALYAcgB9ALcAuAC5ALkAuAC6AHAAuwCCAIIAuwC8AGkAaAC9AL0AaAC+AGwAvwBoAGgAvwC+AHEAtgBwAHAAtgC7ALQAtwC1ALUAtwC5AMAAwQDCAMIAwQDDAMMAwQDEAMQAwQDFAL4AwQC9AL0AwQDAAMUAwQC/AL8AwQC+ALQAgQC2ALYAgQC7ALYAfQC0ALQAfQC3AH0AfAC3ALcAfAC4ALwAuwB/AH8AuwCBAMYAxQDHAMcAxQC/AMgAyQDAAMAAyQC9AMoAywDMAMwAywDNAM4AygDPAM8AygDMANAA0QDSANIA0QDTAMoA1ADLAMsA1ADVAMoAzgDUANQAzgDWANIA1wDQANAA1wDYANkA2gDbANsA2gDcAN0A2QDeAN4A2QDbAN8A4ADhAOEA4ADiAOMA5ADYANgA5ADlAOYA5wDoAOgA5wDpAOoA6wDsAOwA6wDtAOoA7gDrAOsA7gDvAOcA5gDwAPAA5gDgAOAA3wDwAPAA3wDxAPIA0QDzAPMA0QD0ANEA0AD0APQA0AD1ANgA5QDQANAA5QD1APYA9wDiAOIA9wD4APkA+gD7APsA+gD8APoA+QD9AP0A+QD+AOgA6QD/AP8A6QAAAc0AAQHMAMwAAQECAQMBAQEEAQQBAQHNAPMA9AAFAQUB9AAGAfQA9QAGAQYB9QAHAfUA5QAHAQcB5QAIAeUA5AAIAQgB5AAJAcwAAgHPAM8AAgEKAe0AAAHsAOwAAAHpAO8A7gDxAPEA7gDwAOkA5wDsAOwA5wDqAPAA7gDnAOcA7gDqANkA+QDaANoA+QD7AP4A+QDdAN0A+QDZAAIBAQELAQsBAQEMAQEBAwEMAQwBAwENAQUBBgEOAQ4BBgEPAQ8BBgEQARABBgEHARABBwERAREBBwEIAREBCAESARIBCAEJAQoBAgETARMBAgELAeMA2AAUARQB2ADXANcA0gAVARUB0gD3ABYBFwH6APoAFwH8ABgB0wDyAPIA0wDRANQAGQHVANUAGQEaARsBGQHWANYAGQHUABYBHAEZARkBHAEaARcBFgEbARsBFgEZAR0BHgEfAR8BHgEVAeEA4gAgASAB4gD4APcA9gAVARUB9gAfAdMA+ADSANIA+AD3ABgBIAHTANMAIAH4ABUBHgHXANcAHgEUASEBFwEiASIBFwEbAeAA5gDiAOIA5gD2APoA/QAWARYB/QAcAf8AHQHoAOgAHQEfAeYA6AD2APYA6AAfASMBJAElASUBJAEmASMBJQEnAScBJQEoASkBKgErASsBKgEsAS0BLgEvAS8BLgEwAS0BMQEuAS4BMQEyASsBMwEpASkBMwE0ATUBNgEzATMBNgE3ATgBOQE6AToBOQE7ATkBOAE8ATwBOAE9AT4BNQErASsBNQEzAT4BKwE/AT8BKwEsATcBNgFAAUABNgFBAUIBQwFEAUQBQwFFAUYBRwFIAUgBRwFJAUMBSgFFAUUBSgFLATABQQEvAS8BQQE2ATIBMQE/AT8BMQE+ATYBNQEvAS8BNQEtAT4BMQE1ATUBMQEtASMBOAEkASQBOAE6AT0BOAEnAScBOAEjAUwBTQFOAU4BTQFPAVABTAFRAVEBTAFOAVIBUwFUAVQBUwFVAVYBVwFYAVgBVwFZAVoBVgFbAVsBVgFYAU8BTQFcAVwBTQFdAUIBXgFDAUMBXgFfAWABYQFCAUIBYQFeAWIBYwFkAWQBYwFlAWIBZgFjAWMBZgFnAWYBRwFnAWcBRwFoAUcBRgFoAWgBRgFpAUoBQwFqAWoBQwFfAWsBbAFtAW0BbAFuATQBbAEpASkBbAFvAXABcQFyAXIBcQFzAXQBcAF1AXUBcAFyAXEBcAF2AXYBcAF3AXABdAF3AXcBdAF4AXkBegF7AXsBegFuAW8BfAEpASkBfAEqAXsBbgE0ATQBbgFsAW8BbAF9AX0BbAFrAXwBbwF+AX4BbwF9AW0BbgF/AX8BbgF6AYABgQFeAV4BgQFfAWEBggFeAV4BggGAAYMBhAFjAWMBhAFlAYUBgwFnAWcBgwFjAYYBhQFoAWgBhQFnAYcBhgFpAWkBhgFoAYEBiAFfAV8BiAFqAXYBdwE8ATwBdwE5ATsBOQF4AXgBOQF3AXsBNwF5AXkBNwFAAXsBNAE3ATcBNAEzAYkBigGLAYsBigGMAY0BiQGOAY4BiQGLAY8BkAGRAZEBkAGSAY8BkQGTAZMBkQGUAZUBlgGXAZcBlgGYAZkBmgGbAZsBmgGcAZkBnQGaAZoBnQGeAZ8BoAGhAaEBoAGiAaMBpAGlAaUBpAGmAacBqAGgAaABqAGpAaoBqwGsAawBqwGtAa0BqwGuAa4BqwGvAbABpwGfAZ8BpwGgAbABnwGxAbEBnwGyAagBswGpAakBswG0AbUBtgG3AbcBtgG4AZsBnAGoAagBnAGzAZ4BnQGxAbEBnQGwAagBpwGbAZsBpwGZAbABnQGnAacBnQGZAasBqgGPAY8BqgGQAasBjwGvAa8BjwGTAbkBugG7AbsBugG8Ab0BsgGhAaEBsgGfAb4BvwGtAa0BvwGsAcABwQHCAcIBwQHDAa4BxAGtAa0BxAG+AakBtAHFAcUBtAHGAaABqQGiAaIBqQHFAccByAHJAckByAHKAcgBywHKAcoBywHMAcgBxwHNAc0BxwHOAc8B0AHRAdEB0AHSAdMB1AHVAdUB1AHWAdQB0wHXAdcB0wHYAdkB0wHaAdoB0wHVAdsB3AHdAd0B3AHeAd8B4AHhAeEB4AHiAVAB4wFMAUwB4wHkAeUB5gHjAeMB5gHkAecB6AHpAekB6AHqAeoB6wHsAewB6wHtAe4BTQHkAeQBTQFMAV0BTQHvAe8BTQHuAV0B8AHxAfEB8AHyAfMBVgH0AfQBVgFaAVcBVgH1AfUBVgHzAVIBVwH2AfYBVwH1AVMBUgH3AfcBUgH2AfgB+QH6AfoB+QH7AfsB+QH8AfwB+QH9Ad8B/gHgAeAB/gH/AQACAQL+Af4BAQICAgMC3wEEAgQC3wHhAQUCBgIHAgcCBgIIAgkCCgILAgsCCgIMAg0CCQIOAg4CCQILAg8CZwAQAhACZwBlABECYAASAhICYABiABMCDwIUAhQCDwIQAmYAZwAVAhUCZwAWAmcADwIWAhYCDwIRAg8CEwIRAhECEwJgAFkAWgAXAhcCWgAYAhkCGgIbAhsCGgIcAhoCGQJcAFwAGQIdAh4CHAIfAh8CHAIaAhQCIAITAhMCIAIhAmEAYAAhAiECYAATAlwAWwAaAhoCWwAfAjcAIgI4ADgAIgJGABgANAAzADQAGAAXAD0AUgA/AD8AUgBQADQAFwA3ADcAFwAiAk0AMAAvADAATQBMABUAIgIUABQAIgIXAEUARwBEAEQARwBGACICFQBGAEYAFQBEACMCJAIlAiUCJAImAiUCJgJjAGMAJgJiACcCKAIpAikCKAIqAisCLAItAi0CLAIuAi8CMAIxAjECMAIyAisCMwI0AjQCMwI1AjYCNwI4AjgCNwI5AjgCOgI2AjYCOgI7AjwCPQI+Aj4CPQI/Aj4CQAI8AjwCQAJBAkACQgJBAkECQgJDAioCRAJFAkUCRAJGAkcCSAJJAkkCSAJKAksCRwJMAkwCRwJJAkwCTQJLAksCTQJOAk8CUAJRAlECUAJSAlMCTwJUAlQCTwJRAi0CVQIrAisCVQIzAlYCRgJXAlcCRgJEAlgCWQIEAAQAWQICAFoCAABZAlkCAAACAFsCXAJdAl0CXAJeAl8CYAJhAmECYAJiAgAAWgJbAlsCWgJcAmMCJABkAmQCJAAmAGUCZgJnAmcCZgJoAl0CXgJpAmkCXgJqAh0CawJsAmwCawJtAm4CbwJwAnACbwJxAnICYQJzAnMCYQJiAnQC7gF1AnUC7gHkAXYCdwJ4AngCdwJ5AnoCewLqAeoBewLrAXwCegLoAegBegLqAX0CfgJ/An8CfgKAAoEC8gGCAoIC8gHwAfUB8wGDAoMC8wGEAoUCZACGAoYCZABmAIcCiAKJAokCiAKKAosChwKMAowChwKJAo0CiwKOAo4CiwKMAo8CkAKRApECkAKSApMCkAKUApQCkAKVApACjwKVApUCjwKWApcClgKYApgClgKPApkCmgKVApUCmgKUApsCmQKWApYCmQKVApwCmwKXApcCmwKWAiMAIQCdAp0CIQCeAkIAQwCfAp8CQwBJAKACIgChAqECIgAjAEEAogJDAEMAogJKAGoCcgJpAmkCcgJzAqMCSAChAqECSABKAKECIwCjAqMCIwCdAlgApAKlAqUCWgBYAKUCpgJaAFoApgIYAhcCpwJZAFkApwJWAKECSgCgAqACSgCiAqgCqQIhACEAqQKeAiAAqgIhACEAqgKoAqsCNAKkAqQCNAKlAjQCNQKlAqUCNQKmAhUCrAJmAGYArAKGAhICYgCtAq0CYgAmAq0CJgKuAq4CJgIkAhICrwIRAhECrwIWAq0CsAISAhICsAKvArACrQKxArECrQKuAhUCFgKyArICFgKvArACswKvAq8CswKyArMCsAK0ArQCsAKxArUCsgK2ArYCsgKzArYCswK3ArcCswK0ArgCuQINAg0CuQIJAroCuwK8ArwCuwK9Ar4CvwLAAsACvwLBAsICwwK+Ar4CwwK/AsQCxQLGAsYCxQLHAsgCyQLCAsICyQLDArsCygK9Ar0CygLLAswCvgLNAs0CvgLAAr4CzALCAsICzALOAs8COQLQAtACOQI3ArsCugLRAtECugLSAsoCuwLTAtMCuwLRAjECMgLUAtQCMgLVAtYC1wLYAtgC1wLZAtcC2gLZAtkC2gLbAtEC0gLcAtwC0gLdAtMC0QLeAt4C0QLcAt8C1QLgAuAC1QIyAuAC4QLfAt8C4QLiAuMC5AJeAF4AbALjAtgC2QLlAuUC2QLmAucC5gLbAtsC5gLZAugC6QLqAuoC6QLrAuwC7QLuAu4C7QLvAvAC8QLvAu8C8QLuAvIC8wL0AvQC8wL1Al8A9gL3AvcC9gL4AvkC5AL6AvoC5ALjAuoC6wL5AvkC6wLkAvIC+wLcAtwC+wLeAvAC7wL8AvwC7wL9Av4C/QLtAu0C/QLvAv0C/gL/Av8C/gIAA/wC/QIBAwED/QL/AgIDAwPeAd4BAwPdAQQDBQPWAdYBBQPVAckBBgPHAccBBgMHA9YBCAMEAwQDCAMJAwoDAgMLAwsDAgPeAQwDDQMOAw4DDQMPAxADEQMSAxIDEQMTAxQDFQMWAxYDFQMXAxUDFAMDAgMCFAPfARgDGQPJAckBGQMGA9EBGgPPAc8BGgMbAxwDHQPRAdEBHQMaAx4DHwMgAyADHwMhAxoDIgMbAxsDIgMjAx0DJAMaAxoDJAMiAw8DHgMlAyUDHgMgAw4DDwMmAyYDDwMlAycDKAMlAyUDKAMmAxEDKQMTAxMDKQMqAxMDKgMrAysDKgMsAxIDEwMtAy0DEwMrAy4DLwMwAzADLwMxA/sB/AEwAzAD/AEuAzIDGAPKAcoBGAPJAcoBzAEyAzIDzAEzAzQDmgI1AzUDmgKZAjYDNQObApsCNQOZAjcDNgOcApwCNgObArICOAMVAhUCOAOsArICtQI4AzgDtQI5AzcDOgM2AzYDOgM7AzwD1AE9Az0D1AHXAdQBPAPWAdYBPAMIA34CfQI+Az4DfQI/A0ADfgJBA0EDfgI+A8YCxwJCA0IDxwJDA0QDuQJCA0IDuQLGAkUDCQJEA0QDCQK5AgkCRQMKAgoCRQNGA0cDfQJIA0gDfQJ/AkkDSgNLA0sDSgNMA00D6QHsAewB6QHqAewB7QFOA04D7QFPA+0BSQNPA08DSQNLA+sBUAPtAe0BUANJAwACFAMFAgUCFAMWA/4BAgL/Af8BAgJRA/4B3wEAAgAC3wEUAwUCBwIAAgACBwIBAgYCBQJSA1IDBQIWA1MDVAM/Az8DVAM+A1UDVgNDA0MDVgNCA0IDVgNEA0QDVgNXA0QDVwNFA0UDVwNYA0UDWANGA0YDWANZA1oDUwNbA1sDUwM/A08BXANOAU4BXANdA14DXwNVAVUBXwNUAV8DYANUAVQBYANZAWADYQNZAVkBYQNYAWEDYgNYAVgBYgNbAVwDTwFjA2MDTwFcAWQDuQFlA2UDuQFmA7kBuwFmA2YDuwFnA2gDaQNqA2oDaQNrA2sDaQNsA2wDaQNtA2wDbQNuA24DbQNvA24DbwNwA3ADbwNxA3IDZANzA3MDZANlA+wBTgNNA00DTgN0AzEAdQN2A3UDMQAuADUAdwN4A3cDNQAyADIAeQN3A3kDMgA2ADYAegN5A3oDNgA5AHoDOQB7A3sDOQA7AHwDPAB9A30DPAA+AEIAfgNAAEAAfgN/A30DPgCAA4ADPgBgAn4DQgCBA4EDQgCfAoADYAKCA4IDYAJfAoMDhAOFA4UDhAN2AoYDhwNzA3MDhwOIA4kDZQOFA4UDZQNmA3gCiQN2AnYCiQOFA3gCigOJA4kDigOGA4kDhgNlA2UDhgNzA4sDbgOMA4wDbgNwA/sBiwP6AfoBiwOMA40DjgOPA48DjgMxA2oDawONA40DawOOA2wDkANrA2sDkAOOA5ADMAOOA44DMAMxA5ADbAOLA4sDbANuAzADkAP7AfsBkAOLA5EDkgOMAYwBkgOLAZIDkwOLAYsBkwOOAZIDkQOUA5QDkQOVA5MDkgOWA5YDkgOUA5cDmAOZA5kDmAOaA5cDmwOYA5gDmwOcA50DngOfA58DngOgA50DnwO3AbcBnwOYAZ4DnQOhA6EDnQOiA7cBuAGdA50DuAGiA7cBmAG1AbUBmAGWAZ4DowOgA6ADowOkA6UDlQOmA6YDlQORA6MDngOnA6cDngOhA8ABwgGkAaQBwgGmAaMBpQGoA6gDpQGpA6oDnAOrA6sDnAObA6wDugFkA2QDugG5AWgDrQNpA2kDrQOuA64DrwNpA2kDrwNtA20DrwNvA28DrwOwA28DsANxA3EDsAOxA7IDrANyA3IDrANkA10DgAGzA7MDgAGCAbQDtQNrAWsBtQN9AbUDtgN9AX0BtgN+AXIBcwG3A7cDcwG4A3UBcgG5A7kDcgG3A7oDtANtAW0BtANrAX8BuwNtAW0BuwO6A7UDtAO8A7wDtAO9A7wDvgO1A7UDvgO2A0QBRQG4A7gDRQG3A0UBSwG3A7cDSwG5A70DtANJAUkBtAO6A7oDuwNJAUkBuwNIAb0DSQFmAWYBSQFHAb4DvANkAWQBvANiAbwDvQNiAWIBvQNmAb8DwAOlAKUAwAOkAKcAwQOlAKUAwQO/A8IDwwOrAKsAwwOqAK0AxAOrAKsAxAPCA68AxQOtAK0AxQPEA8UDrwDGA8YDrwCxAMADxwOkAKQAxwOzAKUBpgHIA8gDpgHJA8gDygOlAaUBygOpA4kBlwOKAYoBlwOZA4kBjQGXA5cDjQGbA8kDpgGXAZcBpgHCAckDlwGfA58DlwGYAaADpAPIA8gDpAPKA8gDyQOgA6ADyQOfA8IBwwGXAZcBwwGVAYoAiwCiAKIAiwCjAIsAywOjAKMAywOmAIwAjQCoAKgAjQCpAI0AjgCpAKkAjgCsAKwAjgCuAK4AjgCPAK4AjwCwALAAjwCQAJEAigCyALIAigCiAJkAtQCbAJsAtQC5AMIAwwCWAJYAwwCTAJMAwwCVAJUAwwDEAJsAuQCdAJ0AuQC6AKAAfgCeAJ4AfgCAAJ4AgACZAJkAgAC1AMwDzQMMAQwBzQMLAc4DzAMNAQ0BzAMMAc8D0AMPAQ8B0AMOAdEDzwMQARABzwMPAdID0QMRAREB0QMQAdMD0gMSARIB0gMRAc0D1AMLAQsB1AMTAdsBvwLcAdwBvwLDAr8C2wHBAsEC2wHVAysDugItAy0DugK8AiwD0gIrAysD0gK6At0C0gLWA9YD0gIsAyoD1wMsAywD1wPWA9wB2APeAd4B2AMLA9kD2gPbA9sD2gPcA9oD3QPcA9wD3QPeA90D3wPeA94D3wPgA98D4QPgA+AD4QPiA+MD5APlA+UD5APmA+cD6APjA+MD6APkA+kD6APqA+oD6APnA+sD7APtA+0D7APuA+8D8APxA/ED8APyA/MD9AP1A/UD9AP2A/cD+APcA9wD+APbA/kD9wPeA94D9wPcA/oD+QPgA+AD+QPeA/sD+gPiA+ID+gPgA+UD/APjA+MD/AP9A/0D/gPjA+MD/gPnA/4D/wPnA+cD/wPqA+ID6gP7A/sD6gP/A+0D7gMABAAE7gMBBPEDAgTvA+8DAgQDBPUDBATzA/MDBAQFBPMDBQQGBAYEBQQHBAgECQQKBAoECQQLBAwEDQQjAiMCDQQkAvgD9wMMBAwE9wMNBA0EDgQkAiQCDgSuAvcD+QMNBA0E+QMOBPkD+gMOBA4E+gMPBA4EDwSuAq4CDwSxAvoD+wMPBA8E+wMQBA8EEASxArECEAS0Ah8DEQQhAyEDEQQSBBEE/QMSBBIE/QP8AxMEEQQUBBQEEQQfA/4D/QMTBBME/QMRBBUEEwS3ArcCEwQUBP8D/gMVBBUE/gMTBLcCtAIVBBUEtAIQBPsD/wMQBBAE/wMVBPgC9gIWBBYE9gIXBAAEAQQXBBcEAQQWBOgCGATpAukCGAQZBBgEAwQZBBkEAwQCBO4CGgTsAuwCGgQbBBoEBQQbBBsEBQQEBPECHATuAu4CHAQaBAUEGgQHBAcEGgQcBPMCHQT1AvUCHQQeBAoEHwQIBAgEHwQgBB8E1gMgBCAE1gPXAyEEIgQjBCMEIgQkBCUEdgN1A3YDJQQmBH4DJAR/A38DJAQiBCQEfgMnBCcEfgOBAygEKQQqBCoEKQQrBCkELAQrBCsELAQtBCwELgQtBC0ELgQvBC4EMAQvBC8EMAQxBDIEMwQ0BDQEMwQ1BCwEdwN5A3cDLAQpBC4EeQN6A3kDLgQsBDAEegN7A3oDMAQuBDMEfAN9A3wDMwQyBCkEeAN3A3gDKQQoBCoEKwQ2BDYEKwQ3BCsELQQ3BDcELQQ4BC0ELwQ4BDgELwQ5BC8EMQQ5BDkEMQQ6BDQENQQ7BDsENQQ8BD0EIQRVAFUAIQQjBCMEJAQ+BD4EJAQnBD8EQARBBEEEQARCBEMEKgREBEQEKgQ2BCUERQQmBCYERQRGBMICzgLIAsgCzgJHBEgESQRKBEoESQRLBEkETARLBEsETARNBE4ETwRQBFAETwRRBE8EUgRRBFEEUgRTBFIEVARTBFMEVARVBFYEVwRYBFgEVwRZBDcCNgJIBEgENgJJBEwESQQ7AjsCSQQ2Aj0CPAJOBE4EPAJPBFIETwRBAkECTwQ8AlQEUgRDAkMCUgRBAlcEKAJZBFkEKAInAlcCRAJWBFYERAJXBEgEWgQ3AjcCWgTQAtgCWwTWAtYCWwRcBCoCKAJEAkQCKAJXBOEC4AJdBF0E4AJeBEgCRwIvAi8CRwIwAlACTwJcBFwETwLWAk8CUwLWAtYCUwLXAlUCLQJfBF8ELQJgBC0CLgJgBGAELgJhBDACXgQyAjICXgTgAl0EXgROAk4CXgRLAmAEYQRiBGIEYQRjBGQEYgRWAlYCYgRGAl8EYARkBGQEYARiBEkCSgJAAkACSgJCAkwCSQI+Aj4CSQJAAk0CTAI/Aj8CTAI+AlECUgI4AjgCUgI6AjgCOQJRAlECOQJUAkUCRgJjBGMERgJiBIECggJlBGUEggJmBM0CwALLAssCwAK9AvQBZwTzAfMBZwSEAj4EUwAjBCMEUwBVAGgEawBpBGkEawBpAMgAwABqBGoEwADCAL8AbADHAMcAbABrBJYAlwBsBGwElwBtBGwAbQBrBGsEbQBuBMsDiwBoBGgEiwBrAG0AkQBuBG4EkQBvBHAElABxBHEElACVAJcAegBtBG0EegB7AHIEsgBzBHMEsgCzAHkAdwBwBHAEdwCUAGkEaQDJAMkAaQC9AMQAxQB0BHQExQDGAAQBzQB1BHUEzQDLAP0A/gB2BHYE/gB3BMsA1QB1BHUE1QB4BHkE1gB6BHoE1gDOAHoEzgB7BHsEzgDPAHwE+wB9BH0E+wD8AP4A3QB3BHcE3QDeAM8ACgF7BHsECgF+BNwA2gB8BHwE2gD7AH4ECgF/BH8ECgETAdUAGgF4BHgEGgGABPwAFwF9BH0EFwEhAYAEGgGBBIEEGgEcASIBGwF5BHkEGwHWABwB/QCBBIEE/QB2BIIEOwGDBIMEOwF4ATwBPQGEBIQEPQGFBHUBuQOGBIYEuQOHBEQBiARCAUIBiARgAYkEOgGCBIIEOgE7AT0BJwGFBIUEJwEoASYBJAGJBIkEJAE6AVwBXQGKBIoEXQHxAYsESgGMBIwESgFqAY0EcwGOBI4EcwFxAYMEeAGPBI8EeAF0AY4EcQGQBJAEcQF2AY8EdAGGBIYEdAF1AXYBPAGQBJAEPAGEBIoBkQSMAYwBkQSSBK4BrwGTBJMErwGUBKsDmwOVBJUEmwONAZYEqgGXBJcEqgGsAa8BkwGUBJQEkwGUAZgEjgGZBJkEjgGTA5IBkAGWBJYEkAGqAXIDmgSyA7IDmgSbBJwEmQOdBJ0EmQOaA78BngSsAawBngSXBMQBrgGfBJ8ErgGTBCgDoAQmAyYDoATZARsDIwPNAc0BIwOhBM8BGwPOAc4BGwPNAcsByAGhBKEEyAHNAdABzwGiBKIEzwHOAccBBwPOAc4BBwOiBCYD2QEOAw4D2QHaAdMB2QHYAdgB2QGgBKMEEgPVA9UDEgMtA9UD2wGjBKME2wHdAYQDpAR2AnYCpASlBEoDSQOmBKYESQNQA0YEjgJBBEEEjgKnBFMCqATXAtcCqATaAqgEUwKpBKkEUwJUAjUEqgQ8BDwEqgSrBKwEgAJAA0ADgAJ+AvABrQSCAoICrQSuBK8EsASxBJMCkgKQAkUEjQJGBEYEjQKOApECkgKyBLMEsAS0BJgChQKXApcChQKGAqwCnAKGAoYCnAKXArUEtgSqBKoEtgSrBPQC9QK3BLcE9QK4BLkEugS7BLsEugQeBPQCtwS8BL0E8AL8Ar4EEAOjBKMEEAMSAwMDvgTdAd0BvgSjBL8EDAPaAdoBDAMOAwUDvwTVAdUBvwTaAZwCrAI3AzcDrAI4AzgDOQM3AzcDOQM6A0cDwARbA1sDwATBBFQDwgQ+Az4DwgRBA8EEwwRbA1sDwwRaA10DswNOAU4BswNRAYoExARcAVwBxARjA5oEcgOIA4gDcgNzA4UDZgODA4MDZgNnA4oDxQSGA4YDxQSHA6YDkQOSBJIEkQOMAZkEkwPGBMYEkwOWA2MDxASIAYgBxATHBIcEuQPIBMgEuQNLAckEuAONBI0EuANzAYgERAHJBMkERAG4A8gESwGLBIsESwFKAZEEigGcBJwEigGZA5UEjQGYBJgEjQGOAW8EkQByBHIEkQCyAMQAdASVAJUAdARxBMIAlgBqBGoElgBsBMEC1QO8ArwC1QMtA8oEywTMBMwEywTNBMwEuQTKBMoEuQS7BPUCHgS4BLgEHgS6BDYENwRkAGQANwRlADcEOARlAGUAOAQQAjgEOQQQAhACOQQUAjkEOgQUAhQCOgQgAjsEPAQeAh4CPAQcArYEzgSrBKsEzgQbAqcCPQRWAFYAPQRVAHECpwSMAowCpwSOAkQENgSFAoUCNgRkAM8EWgRKBM8ESgTQBKkEVALPAs8CVAI5AsACwQK9Ar0CwQK8AtEEkQLSBNIEkQKyBEQE0QRDBEME0QTSBNEERASYApgCRASFApEC0QSPAo8C0QSYAtME1ARNBE0E1ARLBEoESwTQBNAESwTUBNUE1gRTBFME1gRRBFAEUQTXBNcEUQTWBNgE1QRVBFUE1QRTBNkE2gQpAikC2gQnAtoE2wQnAicC2wRZBNoE2QR5AnkC2QTcBNUE2AR7AnsC2ATdBNYE1QR6AnoC1QR7AtcE1gR8AnwC1gR6AlgEWQTeBN4EWQTbBNsE2gR3AncC2gR5AtAE1ASAAoAC1AR/AtQE0wR/An8C0wRIA94E2wTfBN8E2wR3AmcE4ASEAoQC4AThBOIE4wTEAsQC4wTFAs8E0ASsBKwE0ASAAskCyALiBOIEyALjBAQC5AQDAgMC5ATlBOQECQPlBOUECQMIAw4C5gQNAg0C5gTnBOYECgPnBOcECgMLA/wB/QHoBOgE/QHpBDMD6gQyAzID6gTrBOsE6gQuAy4D6gQvA+gE6wT8AfwB6wQuAxgDMgPoBOgEMgPrBOwEPAPtBO0EPAM9AzwD7AQIAwgD7ATlBAMC5QQVAxUD5QTsBO4EuALnBOcEuAINAuEE7wSEAoQC7wSDAugE6QQYAxgD6QQZAxUD7AQXAxcD7ATtBJoCNAPhBOEENAPvBNgD7gQLAwsD7gTnBOAElALhBOEElAKaAkcE4wTIAkoEWgRIBJQC4ASTArEEZQRmBO8B7gHwBPAE7gF0AvAEdALxBPEEdALyBPEE8wTwBPAE8wT0BPIEdAL1BPUEdAJ1AvYE9wT4BPgE9wT5BPoE+wT8BPwE+wT9BPsE/gT9BP0E/gT/BPIE9QQABQAF9QQBBQIFAwX2BPYEAwX3BK8EZgQEBWYErwSxBGYEggIFBQUFggKuBCwCKwKrAqsCKwI0AgYFBwUCBQIFBwUDBQEF+gQABQAF+gT8BAgFCQX+BP4ECQX/BIgC9gSKAooC9gT4BAoFBgULBQYFCgUJBfwE/QTxBPEE/QTzBPEE8gT8BPwE8gQABQYFiAILBQsFiAIMBfkEDQX4BPgEDQWKAg4FZQIPBQ8FZQJnAiUAWAInACcAWAIEAGYCYwJoAmgCYwJkAkAEEAVCBEIEEAURBc4EEgUbAhsCEgUZAhIFawIZAhkCawIdAg8FZwIxADEAZwIvACYAJwArACsAJwAqABwAWwIdAB0AWwJdAicABAAqACoABAAFAGICYAI/AD8AYAI+AAEAAAAcABwAAABbAjwEqwQcAhwCqwQbAmcCaAIvAC8AaAJNAFAATwBzAnMCTwBpAoADEwV9A30DEwUzBE8AHQBpAmkCHQBdAiYAKwBkAmQCKwBLAFwAHQJeAF4AHQJsAiYERgRCBEIERgRBBHACcQKJAokCcQKMAj8AUABiAmICUABzAk0AaAJLAEsAaAJkAtQC1QJtAm0C1QJsAtUC3wJsAmwC3wLjAvMC8gLdAt0C8gLcAhQFHQQVBRUFHQQWBfoC4wLiAuIC4wLfAvsC8gK8BLwE8gL0Av8CAAPlAuUCAAMXBeUC5gL/Av8C5gIBA+YC5wIBAwED5wIYBQ8FEQUOBQ4FEQUQBQ8FdgMRBXYDDwUxABUFGQUUBRQFGQUaBcoEuwQaBRoFuwQUBd0CFgXzAvMCFgUdBLsEHgQUBRQFHgQdBCYEEQV2AxEFJgRCBDMEEwU1BDUEEwWqBIIDGwWAA4ADGwUTBRsFtQQTBRMFtQSqBBwFPwSnBKcEPwRBBPwCAQO9BL0EAQMYBW8CHAVxAnECHAWnBA0FcAKKAooCcAKJAlsE2AIXBRcF2ALlAlwDgQFdA10DgQGAAYQBgwFeA14DgwFfA4MBhQFfA18DhQFgA4UBhgFgA2ADhgFhA4YBhwFhA2EDhwFiA2MDiAFcA1wDiAGBAboBrAOVA5UDrAOUA6UDvAGVA5UDvAG6Aa4DrQOhA6EDrQOnA68DrgOiA6IDrgOhA7gBsAOiA6IDsAOvA7EDsAO2AbYBsAO4AbIDmwSWA5YDmwTGBJQDrAOWA5YDrAOyA8ADvwNPA08DvwNOA04DvwN0A3QDvwPBAwgCwwMHAgcCwwPCAwcCwgMBAgECwgPEAwECxAMCAgICxAPFAwICxQNRA1EDxQPGAx0FxwNMA0wDxwNLA8cDwANLA0sDwANPA80DzANTA1MDzANUA8wDzgNUA1QDzgPCBNADzwNVA1UDzwNWA1YDzwNXA1cDzwPRA1cD0QNYA1gD0QPSA1gD0gNZA1kD0gPTA8MEHgVaA1oDHgXUA9QDzQNaA1oDzQNTA4gBxwRqAWoBxwSMBMcDHQWzALMAHQVzBNQDHgUTARMBHgV/BB0DHAMUBBQEHAO3Au8BrQRdAV0BrQTwAfQE8wQfBR8F8wQgBf0E/wTzBPME/wQgBQoFIAUJBQkFIAX/BAgFBwUJBQkFBwUGBUcCSwIwAjACSwJeBF8AXQBcAF0AXwD3AsQBnwSaA5oDnwSdBMQBmgO+Ab4BmgOYA78BvgGcA5wDvgGYA54EvwGqA6oDvwGcA8UBxgHAAcABxgHBAaQBogHAAcABogHFAaEBogGjAaMBogGkAaMBqAOhAaEBqAO9AbcCHAO2ArYCHAMhBR8DJAMUBBQEJAMdA9cDKgMiBSIFKgMpA9wBwwLYA9gDwwLJAuIE7gTJAskC7gTYA7gC7gTEAsQC7gTiBMQCxgK4ArgCxgK5Al4A5AJfAF8A5ALrAl8A6wL2AvYC6wLpAvYC6QIXBBcE6QIZBAIEAAQZBBkEAAQXBAIE8QMABAAE8QPtA/ED8gPtA+0D8gPrA1cBUgFZAVkBUgFUAYMCIwX1AfUBIwX2Ae8EJAWDAoMCJAUjBSQF7wQlBSUF7wQ0AzUDJgU0AzQDJgUlBSYFNQM7AzsDNQM2A9IBIQXRAdEBIQUcA3UC5AEnBScF5AHmAX0CRwM/Az8DRwNbA98EdwKlBKUEdwJ2AooDeALcBNwEeAJ5AnUCJwX1BPUEJwUoBfUEKAUBBQEFKAUpBSoF+gQpBSkF+gQBBVAD6wHdBN0E6wF7AisF+wQqBSoF+wT6BCwF/gQrBSsF/gT7BC0FCAUsBSwFCAX+BC4FBwUtBS0FBwUIBQcFLgUDBQMFLgUvBQMFLwX3BPcELwUwBfcEMAX5BPkEMAUxBTEFMgX5BPkEMgUNBXACDQVuAm4CDQUyBSoEQwQoBCgEQwQzBTQFMwXSBNIEMwVDBNIEsgQ0BY0CswSLAocCiwK0BLQEiwKzBK8EBAUMBQwFBAULBQoFHwUgBR8FCgU1Ba0E7wH0BPQE7wHwBK0E9ASuBK4E9AQfBTUFBQUfBR8FBQWuBDUFCwUEBQsFNQUKBWYEBQUEBQQFBQU1BbQEDAWHAocCDAWIAgwFtASvBK8EtASwBIgCBgX2BPYEBgUCBSUDIAMnAycDIAMiBdcDIgUhAyEDIgUgAyEDEgTXA9cDEgQgBBIE/AMgBCAE/AMIBAkECATlA+UDCAT8A+UD5gMJBAkE5gM2BQ0DNwUPAw8DNwUeAx8DHgMkAyQDHgM3BRYF3QIfBB8E3QLWAxUFFgUKBAoEFgUfBAoECwQVBRUFCwQZBeED6QPiA+ID6QPqA/QD8wM4BTgF8wMGBDkFCwQ2BTYFCwQJBDoFGgU7BTsFGgUZBcsEygQ6BToFygQaBTsFGQU5BTkFGQULBDwFPQU+BT4FPQU/BT0FQAU/BT8FQAVBBUAFQgVBBUIFQwVBBUMFRAVBBUEFRAVFBUQFRgVFBUUFRgVHBUYFSAVHBUgFSQVHBUcFSQVKBUkFSwVKBUsFTAVKBUwFTQVKBUoFTQVOBU0FTwVOBfYB+QH3AfcB+QH4AfkB9gH9Af0B9gEjBf0BIwXpBOkEIwUkBeIBjwPhAeEBjwMxAwQC4QEvAy8D4QExAy8D6gQEAgQC6gTkBAwCUgMLAgsCUgMWAw4CCwIXAxcDCwIWAxcD7QQOAg4C7QTmBIoD5gHFBMUE5gHlAeYBigMnBScFigPcBCcF3AQoBSgF3ATZBCgF2QQpBSkF2QQpAqQEpgSlBKUEpgRQA90E3wRQA1AD3wSlBNgE3gTdBN0E3gTfBFUEWATYBNgEWATeBEcD6AHABMAE6AHnAUgDfAJHA0cDfALoAdME1wRIA0gD1wR8Ak0EUATTBNMEUATXBAkD5AQzAzMD5ATqBAQDCQPMAcwBCQMzAwoD5gQ9Az0D5gTtBAIDCgPXAdcBCgM9A+kEJAUZAxkDJAUlBRkDJQUGAwYDJQUmBQYDJgUHAwcDJgU7AwcDOwOiBKIEOwM6AzkD0AE6AzoD0AGiBNABOQPSAdIBOQO1ArYCIQW1ArUCIQXSAQUDBAPLAcsBBAPMAaEEvwTLAcsBvwQFAyMDDAOhBKEEDAO/BCIDDQMjAyMDDQMMAyQDNwUiAyIDNwUNAwMDAgPYAdgBAgPXAb4EAwOgBKAEAwPYAaAEKAO+BL4EKAMQAxEDEAMnAycDEAMoAyIFKQMnAycDKQMRA0wETgRNBE0ETgRQBDsCPQJMBEwEPQJOBD0COwI/Aj8COwI6AlICTQI6AjoCTQI/Ak0CUgJOAk4CUgJQAlwEXQRQAlACXQROAlsE4QJcBFwE4QJdBOECWwTiAuICWwQXBQAD+gIXBRcF+gLiAv4C+QIAAwAD+QL6Au0C6gL+Av4C6gL5Au0C7ALqAuoC7ALoAhgE6AIbBBsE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";var Vs={index:[72,46,16,0],middle:[66,82,42],ring:[68,86,42],pinky:[66,84,40],thumb:[-8.3,8.9,-22.9,-25.1,-19.5]};var ft=(s,e,t)=>new N(s,e,t),Ws=Math.PI/180,Du=(s,e,t)=>Math.min(t,Math.max(e,s)),xf=s=>(s=Du(s,0,1),s*s*(3-2*s)),Xs=[2.6,1.56,.52,-.52,-1.56,-2.6],Nu=[.068,.056,.044,.034,.024,.018],cy=[53,57,61,61,57,53],uy=[82.41,110,146.83,196,246.94,329.63],hy=2.2,yf="gc-tuning-guitar-flat";function dy(s){let e,t,n=[],i=()=>{e||(e=s?s():new(window.AudioContext||window.webkitAudioContext),t=uy.map(o=>{let l=Math.round(e.sampleRate/o-.5),c=e.sampleRate*3|0,u=e.createBuffer(1,c,e.sampleRate),h=u.getChannelData(0),d=0;for(let f=0;f<l;f++)d+=(Math.random()*2-1-d)*.45,h[f]=d;for(let f=l;f<c;f++)h[f]=.4985*(h[f-l]+h[Math.max(0,f-l-1)]);for(let f=0;f<3e3;f++)h[c-1-f]*=f/3e3;return{b:u,fix:o*(l+.5)/e.sampleRate}})),e.resume()},r=(o,l)=>t[o].fix*2**(l/1200),a=(o,l)=>{let c=n[o];if(c)try{c.g.gain.setTargetAtTime(0,l,.012),c.s.stop(l+.1)}catch{}n[o]=null};return{pluck(o,l,c=0,u=.5){try{i();let h=e.currentTime+c,d=e.createBufferSource(),f=e.createGain();a(o,h),d.buffer=t[o].b,d.playbackRate.value=r(o,l),f.gain.value=u,d.connect(f).connect(e.destination),d.start(h),n[o]={s:d,g:f}}catch{}},bend(o,l){n[o]&&n[o].s.playbackRate.setTargetAtTime(r(o,l),e.currentTime,.01)},hush(){if(e)for(let o=0;o<6;o++)a(o,e.currentTime)},close(){e&&(this.hush(),s||e.close()),e=null}}}function fy(s,e){let t=[226,146,66,66,146,226],n=c=>c<3,i=c=>n(c)?36:184,r=c=>(n(c)?80:140)+[-6,0,6,-6,0,6][c];s.innerHTML='<svg viewBox="0 -30 400 280" aria-hidden="true" style="width:100%;height:100%;display:block"><path d="M284 74H400V146H284Z" fill="#8a5230"/><path d="M296 74L270 52L34 46Q18 78 34 110Q18 142 34 174L270 168L296 146Z" fill="#7a3322"/>'+[66,126].map(c=>`<rect x="44" y="${c}" width="214" height="28" rx="14" fill="#2b1510"/>`).join("")+t.map((c,u)=>`<path data-s d="M256 ${r(u)}H${c}" fill="none" stroke-width="${3.4-u*.35}"/><rect x="${c-5}" y="${n(u)?66:126}" width="10" height="28" rx="3" fill="#efe9d8"/><rect x="${c-13}" y="${i(u)-13}" width="26" height="26" rx="5" fill="#b9bdbf"/><g transform="translate(${c} ${i(u)})"><rect data-b x="-24" y="-9" width="48" height="18" rx="9" fill="#f1f5f6"/></g>`).join("")+"</svg>";let a=s.querySelectorAll("[data-s]"),o=s.querySelectorAll("[data-b]"),l=()=>{a.forEach((c,u)=>c.setAttribute("stroke",u===e.sel?"#ffb02e":"#d9d2bd")),o.forEach((c,u)=>{c.setAttribute("stroke",u===e.sel?"#5b52a8":"#6f7c81"),c.setAttribute("stroke-width",u===e.sel?5:2),c.setAttribute("fill",u===e.sel?"#ffb02e":"#f1f5f6"),c.setAttribute("transform",`rotate(${-e.turn[u]})`)})};return l(),{kind:"flat",spots(){let c=s.clientWidth||1,u=s.clientHeight||1,h=Math.min(c/400,u/280);return t.map((d,f)=>[.5+(d-200)*h/c,.5+((n(f)?-10:230)-110)*h/u])},draw:l,ring:l,strum(c){for(let u=0;u<6;u++)c(u,u*.06);return 1500},destroy(){s.innerHTML=""}}}async function py(s,e,t){let n=document.createElement("canvas");n.style.cssText="width:100%;height:100%;display:block;touch-action:none",n.setAttribute("aria-hidden","true");let i=new hl({canvas:n,antialias:!0,powerPreference:"high-performance",failIfMajorPerformanceCaveat:!t.force});i.shadowMap.enabled=!0,i.shadowMap.type=Wi;let r=new dr;r.background=new Ge("#d9d3e6");let a=new Nt(30,1,1,300);a.up.set(0,1,0),r.add(new kr("#ffffff","#8b7a86",1.7));let o=new Vi("#fff3e0",2.6);o.castShadow=!0,Object.assign(o.shadow.camera,{left:-16,right:16,top:14,bottom:-14,near:5,far:90}),o.shadow.mapSize.set(1024,1024),o.shadow.bias=-.0012,o.shadow.normalBias=.04,r.add(o,o.target);let l=(V,w=.6,U=0)=>new _n({color:V,roughness:w,metalness:U});function c(V,w,U=0,Y=0,j=0,ae=r,re=!1){let Te=new zt(V,w);return Te.position.set(U,Y,j),Te.castShadow=re,Te.receiveShadow=!0,ae.add(Te),Te}let u=-1.05,h=new wt,d=new wt,f=new wt,g=new wt;r.add(h),h.add(d,f);{let V=document.createElement("canvas");V.width=64,V.height=512;let w=V.getContext("2d");w.fillStyle="#d8a25c",w.fillRect(0,0,64,512);for(let oe=0;oe<512;oe+=4)w.fillStyle=`rgba(110,60,20,${.04+oe*29%13/95})`,w.fillRect(0,oe+oe*7%3,64,1.5);let U=new Mr(V);U.colorSpace=Rt,U.wrapS=U.wrapT=Bn,U.repeat.set(1/40,1/40);let Y=[[-33,0],[-32.4,8],[-28.5,15.5],[-21,19.6],[-13,18.8],[-6,15.2],[-.5,13.4],[5,13.9],[10.5,14.4],[14.6,11.6],[16.4,6],[16.6,0]],j=Y.concat(Y.slice(1,-1).reverse().map(([oe,ze])=>[oe,-ze])),ae=oe=>new Cn(new Cs(j.map(([ze,_t])=>ft(-8+(ze+8)*oe,_t*oe,0)),!0,"centripetal").getPoints(110).map(ze=>new le(ze.x,ze.y))),re=oe=>{let ze=new Cn;return ze.absarc(0,0,5,0,Math.PI*2,!0),oe.holes.push(ze),oe};c(new Dr(re(ae(.985)),48),new _n({map:U,roughness:.5}),0,0,u,h),c(new bi(re(ae(1)),{depth:10,bevelEnabled:!1,curveSegments:48}),[l("#f0e2c4"),l("#5a2f1c",.45)],0,0,u-10.02,h),c(new Es(9,40),l("#1d120c",1),0,0,u-7,h);for(let[oe,ze,_t]of[[5.05,5.3,"#2a1a12"],[5.55,6.1,"#7a4a22"],[6.3,6.45,"#2a1a12"]])c(new Nr(oe,ze,64),l(_t),0,0,u+.015,h);c(new Jt(3.2,15.5,.75),l("#2a1812",.5),-17.2,0,u+.37,f),c(new Jt(.28,7.4,.5),l("#f3ecd9"),-16.5,0,u+.85,f),c(new Jt(1,7.6,.3),l("#f3ecd9"),-18,0,u+.85,f);let Te=-16.5,ee=65;c(new Jt(44.4,5.9,.6),l("#2c1a13",.6),4.2+22.2,0,-.62,d);let Re=new Cn;Re.moveTo(2.95,0),Re.absellipse(0,0,2.95,1.75,0,Math.PI,!0),Re.lineTo(2.95,0);let Ae=new bi(Re,{depth:32,bevelEnabled:!1,curveSegments:28});Ae.applyMatrix4(new Ye().makeBasis(ft(0,1,0),ft(0,0,1),ft(1,0,0))),c(Ae,l("#6d3c20",.5),16.5,0,-.9,d,!0),c(new Jt(.5,5.9,.75),l("#f3ecd9"),48.75,0,-.4,d)}{for(let U=1;U<=20;U++)c(new Jt(.16,5.8,.14),l("#d9d4c6",.3,.7),-16.5+65*2**(-U/12),0,-.28,d);for(let U of[5,7,9,15,17])c(new Es(.32,20),l("#efe9dc"),-16.5+65*(2**(-U/12)+2**(-(U-1)/12))/2,0,-.31,d)}d.add(g);let x=new wt;x.position.set(49,0,-.35),x.rotation.y=.14,g.add(x);let p=2.1,m=new Cn;m.moveTo(0,-2.95),m.lineTo(2,-3.6),m.lineTo(15.4,-3.8),m.quadraticCurveTo(16.6,-2,15.9,0),m.quadraticCurveTo(16.6,2,15.4,3.8),m.lineTo(2,3.6),m.lineTo(0,2.95);for(let V of[1,-1]){let w=new zi;w.absarc(3,V*1.85,.72,Math.PI/2,Math.PI*1.5,!1),w.absarc(13.6,V*1.85,.72,-Math.PI/2,Math.PI/2,!1),m.holes.push(w)}c(new bi(m,{depth:p,bevelEnabled:!1}),l("#7a3d20",.45),0,0,-p,x,!0);let b=l("#d6d3cb",.3,.7),E=l("#efe9d8",.4),S=new Ur(1,28,18);S.scale(1.2,.46,1);for(let V of[1,-1])c(new Jt(11.4,.16,1.5),b,8,V*3.85,-p/2,x,!0);let A=cy.map((V,w)=>{let U=w<3?1:-1,Y=V-49,j=-p/2,ae=U*4.5,re=new wt;re.position.set(Y,U*1.85,j),x.add(re),c(new Rn(.42,.42,1.6,18),E,0,0,0,re,!0),c(new Jt(.12,1.3,.1),l("#55524c",.6),0,0,-.42,re),c(new Rn(.62,.62,.5,20),b,Y,U*4.1,j,x,!0),c(new Rn(.2,.2,2.4,12),b,Y,ae,j-1.2,x,!0).rotation.x=Math.PI/2;let Te=c(S,l("#f3efe4",.35),Y,ae,j-3.1,x,!0);Te.userData.string=w;let ee=ft(-.4,Xs[w]*.8,.3),Re=ft(Y,U*[2.15,1.85,1.55,1.55,1.85,2.15][w],j+.45),Ae=Re.clone().sub(ee),oe=c(new Rn(Nu[w]*1.6,Nu[w]*1.6,Ae.length(),8),new _n({color:w<3?"#d9b27c":"#f2f2f4",roughness:.3,metalness:.3,emissive:"#ff8a1c",emissiveIntensity:0}),0,0,0,x);return oe.position.copy(ee).addScaledVector(Ae,.5),oe.quaternion.setFromUnitVectors(ft(0,1,0),Ae.normalize()),{up:U,post:re,button:Te,string:oe}}),M=new wt,_=new gn({color:"#e2550f"});x.add(M),M.visible=!1,M.rotation.x=Math.PI,c(new Fr(1.75,.13,8,40,Math.PI*1.35),_,0,0,0,M).receiveShadow=!1;{let V=c(new Tr(.42,.95,14),_,0,0,0,M),w=Math.PI*1.35;V.position.set(1.75*Math.cos(w),1.75*Math.sin(w),0),V.rotation.z=w}let T=40,D=-16.5,C=48.5,F=Xs.map((V,w)=>{let U=new zt(new Rn(1,1,1,7,T,!1),new _n({color:w<4?"#c98d4e":"#e6e6ea",roughness:.3,metalness:.55,emissive:"#ff8a1c",emissiveIntensity:0}));return U.userData.base=U.geometry.attributes.position.array.slice(),U.frustumCulled=!1,r.add(U),U});function k(V,w,U,Y){let j=F[V],ae=j.userData.base,re=j.geometry.attributes.position,Te=Nu[V]*1.15;for(let ee=0;ee<re.count;ee++){let Re=ae[ee*3+1]+.5,Ae=Y==null?Math.sin(Math.PI*Re)*1.15:Re<Y?Re/Y:(1-Re)/(1-Y);re.array[ee*3]=D+Re*(C-D),re.array[ee*3+1]=Xs[V]*(1-.2*Re)+ae[ee*3]*Te+w*Ae,re.array[ee*3+2]=ae[ee*3+2]*Te}re.needsUpdate=!0,j.material.emissiveIntensity=A[V].string.material.emissiveIntensity=U}let P=new wt,B=new wt;r.add(P),P.add(B),P.visible=!1;let W=2.15,Z=-18,G=ft(0,0,0),ne=ft(0,0,0),X;{let V=new Cn;V.moveTo(0,0),V.bezierCurveTo(.35,.05,1.35,1.75,1.3,2.35),V.bezierCurveTo(1.2,3.05,-1.2,3.05,-1.3,2.35),V.bezierCurveTo(-1.35,1.75,-.35,.05,0,0);let w=new bi(V,{depth:.07,bevelEnabled:!0,bevelSize:.03,bevelThickness:.02,bevelSegments:2,curveSegments:20});w.translate(0,-W,-.035),w.rotateX(Math.PI/2),B.position.set(0,0,W),c(w,l("#f26a1b",.35),0,0,0,B,!0).rotation.z=Z*.7*Ws}function ie(V){let w={},U;V.updateMatrixWorld(!0),V.traverse(ht=>{ht.name&&(w[ht.name]=ht),ht.isSkinnedMesh&&(U=ht)});let Y={};for(let ht in w)Y[ht]={p:w[ht].getWorldPosition(ft()),q:w[ht].getWorldQuaternion(new Pt)};let j=["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],ae=["index","middle","ring","pinky"].map(ht=>j.map(Gt=>`${ht}-finger-${Gt}`));ae.push(["thumb-metacarpal","thumb-phalanx-proximal","thumb-phalanx-distal","thumb-tip"]);for(let ht of ae){let Gt=w.wrist;for(let en of ht)Gt.attach(w[en]),Gt=w[en]}let re=(ht,Gt)=>{let en=Y[w[ht].parent.name].q.clone().invert();for(let[$n,Mn]of Gt)w[ht].quaternion.premultiply(new Pt().setFromAxisAngle($n.clone().normalize().applyQuaternion(en),Mn*Ws))};for(let ht of["index","middle","ring","pinky"]){let Gt=j.map($n=>`${ht}-finger-${$n}`),en=Y[Gt[2]].p.clone().sub(Y[Gt[1]].p).normalize().cross(ft(-1,0,0));re(Gt[1],[[en,Vs[ht][0]],[ft(1,0,0),Vs[ht][3]||0]]),re(Gt[2],[[en,Vs[ht][1]]]),re(Gt[3],[[en,Vs[ht][2]]])}let Te=Vs.thumb,ee=ft(1,0,0).applyQuaternion(Y["thumb-phalanx-distal"].q);re("thumb-metacarpal",[[ft(1,0,0),Te[0]],[ft(0,1,0),Te[1]],[ft(0,0,1),Te[2]]]),re("thumb-phalanx-proximal",[[ee,Te[3]]]),re("thumb-phalanx-distal",[[ee,Te[4]]]),V.updateMatrixWorld(!0);let Re=ht=>w[ht].getWorldPosition(ft()),Ae=Re("index-finger-phalanx-distal").lerp(Re("index-finger-tip"),.45).lerp(Re("thumb-phalanx-distal").lerp(Re("thumb-tip"),.75),.5),oe=new Pt().setFromRotationMatrix(new Ye().makeBasis(ft(0,0,1),ft(-1,0,0),ft(0,-1,0)));oe.premultiply(new Pt().setFromAxisAngle(ft(0,1,0),14*Ws)).premultiply(new Pt().setFromAxisAngle(ft(0,0,1),Z*Ws));let ze=Re("wrist");V.quaternion.copy(oe),V.scale.setScalar(100),V.position.copy(ft(0,0,W).sub(Ae.multiplyScalar(100).applyQuaternion(oe))),U.material=l("#b97a55",.62),U.castShadow=U.receiveShadow=!0,U.frustumCulled=!1,P.add(V),G.copy(ze.add(ft(-.004,-.002,.002)).multiplyScalar(100).applyQuaternion(oe).add(V.position)),ne.copy(G).add(ft(-23,10,5.5));let _t=l("#39488c",.95),an=l("#2d3a75",.95);X=new wt,r.add(X),X.visible=!1;let qs=(ht,Gt,en,$n,Mn)=>{c(new Rn(Gt,ht,$n-en,36,1),Mn,0,0,(en+$n)/2,X,!0).rotation.x=Math.PI/2};qs(1.13,1.12,0,.1,an),qs(1,1.42,.1,1,_t)}let me=5.4,be=.3,Xe=.17*.8,K=V=>-me*Math.sin(Math.PI*V),ve=Xs.map(V=>Math.asin(Du(-(V-Xe)/me,-1,1))/Math.PI);function Ee(V){let w=K(V),U=1-xf((Math.abs(V)-.2)/.3);P.position.set(-.018*w*w,w,U*-be+(1-U)*.9),P.quaternion.setFromAxisAngle(ft(0,0,1),w/26).multiply(new Pt().setFromAxisAngle(ft(1,0,0),14*Math.cos(Math.PI*V)*Ws)),P.updateMatrixWorld(!0);let Y=G.clone().applyMatrix4(P.matrixWorld);X.position.copy(Y),X.up.set(0,1,0),X.lookAt(ne),X.scale.set(3.35,2.75,Y.distanceTo(ne))}let Ue={tune:[[54.8,5.5,-36],[56.4,-.1,-2.4],[0,1,0],[65,26,-34],[56,0,0]],strum:[[-3,36,28],[1,0,0],[0,0,1],[-5,26,38],[0,0,0]]},de=Ue.tune.map(V=>ft(...V)),Le=null;function pt(){let V=Math.max(1,1.9/a.aspect);a.up.copy(de[2]).normalize(),a.position.copy(de[0]).sub(de[1]).multiplyScalar(V).add(de[1]),a.lookAt(de[1]),a.updateMatrixWorld(),o.position.copy(de[3]),o.target.position.copy(de[4]),o.target.updateMatrixWorld()}function Oe(V,w){Le={from:de.map(U=>U.clone()),to:Ue[V].map(U=>ft(...U)),t0:performance.now(),ms:matchMedia("(prefers-reduced-motion: reduce)").matches?1:w}}let qe=0,it=1,te=1,pe=[1.5,1,.8];function ce(){it=s.clientWidth||1,te=s.clientHeight||1,i.setPixelRatio(Math.min(devicePixelRatio||1,pe[qe])),i.setSize(it,te,!1),a.aspect=it/te,a.updateProjectionMatrix(),pt()}function we(V){qe=V,V===2&&(o.castShadow=!1),ce(),t.detail(V)}let ge=0,Ve=0,Ce=0,Ze=0,Je=0,et=!1,I=0,St=-1e9,$e=1,ct=[-1e9,-1e9,-1e9,-1e9,-1e9,-1e9],fe=[];function vt(V){A.forEach((Y,j)=>{let ae=e.turn[j]*Ws;Y.button.rotation.z=-ae,Y.post.rotation.y=ae/14,Y.button.material.color.set(j===e.sel?"#ffb02e":"#f3efe4")});let w=A[e.sel];M.visible=V-St<350,M.visible&&(M.position.copy(w.button.position),M.scale.set(1,$e,1));let U=null;if(I&&(U=Du((V-I)/1100,0,1)-.5,Ee(U)),F.forEach((Y,j)=>{let ae=(V-ct[j])/1e3,re=ae<0?0:Math.exp(-ae*2.2),Te=Math.max(re>.02?re*.8:0,j===e.sel?.35:0);if(U!=null&&U<ve[j]&&K(U)<Xs[j])return k(j,K(U)-Xs[j],.5,(0-D)/(C-D));let ee=re>.02&&ae<3?.16*re*Math.cos(V/1e3*(70+j*9)):0,Re=ee+"/"+Te;fe[j]!==Re&&(fe[j]=Re,k(j,ee,Te))}),Le){let Y=xf((V-Le.t0)/Le.ms);de.forEach((j,ae)=>j.lerpVectors(Le.from[ae],Le.to[ae],Y)),pt(),Y>=1&&(Le=null),t.moved()}}function Be(V){if(Ve=0,et)return;let w=performance.now();if(vt(w),i.render(r,a),Ce&&V-Ce<1e3&&(Ze+=V-Ce,Je++),Ce=V,Je>=24){let U=Ze/Je;if(Ze=Je=0,t.speed(Math.round(1e3/U)),U>38&&!document.hidden){if(qe<2)we(qe+1);else if(U>66)return t.tooSlow()}}w<ge||Le?Ve=requestAnimationFrame(Be):Ce=0}let Fe=V=>{ge=Math.max(ge,performance.now()+V),!Ve&&!et&&(Ve=requestAnimationFrame(Be))},R=Uint8Array.from(atob(_f),V=>V.charCodeAt(0)).buffer;ie((await new pl().parseAsync(R,"")).scene),s.replaceChildren(n),ce(),n.addEventListener("webglcontextlost",V=>{V.preventDefault(),et||t.tooSlow()});let y=new Uint8Array(4),O=i.getContext(),se=()=>{let V=performance.now();return i.render(r,a),O.readPixels(0,0,1,1,O.RGBA,O.UNSIGNED_BYTE,y),performance.now()-V};P.visible=X.visible=M.visible=!0,Ee(0),vt(performance.now()),se(),P.visible=X.visible=!1;let Q=()=>(se(),[se(),se(),se(),se(),se()].sort((w,U)=>w-U)[2]),ue=Q();for(;ue>30&&qe<2;)we(qe+1),ue=Q();if(t.timed(Math.round(ue*10)/10,qe),ue>60)throw i.dispose(),new Error("too slow for 3D: "+ue.toFixed(0)+" ms a picture");let _e=new ResizeObserver(()=>{ce(),t.moved(),Fe(0)});_e.observe(s);let J=new Xr,$=new le,he=ft(0,0,0);return n.addEventListener("pointerdown",V=>{let w=n.getBoundingClientRect();$.set((V.clientX-w.left)/w.width*2-1,1-(V.clientY-w.top)/w.height*2),J.setFromCamera($,a);let U=J.intersectObjects(A.map(Y=>Y.button))[0];U&&t.pick(U.object.userData.string)}),Fe(0),{kind:"3d",draw:()=>Fe(60),spots:()=>A.map(V=>(V.button.getWorldPosition(he),he.y+=V.up*2.3,he.project(a),[(he.x+1)/2,(1-he.y)/2])),ring(V){ct[V]=performance.now(),Fe(2600)},turning(V){St=performance.now(),$e=V>0?1:-1,Fe(450)},strum(V){Oe("strum",700);let w=performance.now()+750;return setTimeout(()=>{et||(P.visible=X.visible=!0,I=performance.now(),ve.forEach((U,Y)=>{let j=(U+.5)*1100;V(Y,j/1e3),ct[Y]=I+j}),Fe(3200))},750),setTimeout(()=>{et||(P.visible=X.visible=!1,I=0,Oe("tune",700),Fe(800))},3150),Fe(4200),3900},destroy(){et=!0,cancelAnimationFrame(Ve),_e.disconnect(),r.traverse(V=>{V.geometry&&V.geometry.dispose()}),i.dispose(),n.remove()}}}var my={loading:"Loading the guitar",peg:s=>`${s} string tuner`,letters:["E","A","D","G","B","e"],names:["low E","A","D","G","B","high e"]};function gy(s,e){let t={...my,...e.text},n=null,i=!1,r=0,a={sel:e.selected||0,turn:[0,0,0,0,0,0]},o=dy(e.audio),l={kind:"",ms:0,detail:0,fps:0};s.style.position="relative";let c=document.createElement("div"),u=document.createElement("div"),h=document.createElement("div");c.style.cssText="position:absolute;inset:0;overflow:hidden;border-radius:10px;background:#d9d3e6",u.style.cssText="position:absolute;inset:0;display:grid;place-items:center;font-weight:600;color:#1a1a18",u.textContent=t.loading,s.replaceChildren(c,h,u);let d=a.turn.map((A,M)=>{let _=document.createElement("button");return _.type="button",_.style.cssText="position:absolute;width:44px;height:44px;min-height:0;padding:0;margin:-22px 0 0 -22px;border-radius:50%;font-weight:700;font-size:19px;line-height:1",_.hidden=!0,_.onclick=()=>x(M),h.append(_),_});function f(){d.forEach((A,M)=>{A.textContent=t.letters[M],A.setAttribute("aria-label",t.peg(t.names[M])),A.setAttribute("aria-pressed",M===a.sel),A.style.background=M===a.sel?"#5b52a8":"#fff",A.style.color=M===a.sel?"#fff":"#1a1a18",A.style.border="2px solid "+(M===a.sel?"#fff":"#5e5e58")})}function g(){if(!n)return;let A=n.spots();d.forEach((M,_)=>{let[T,D]=A[_];M.style.left=T*100+"%",M.style.top=D*100+"%",M.hidden=r>performance.now()})}function x(A){r>performance.now()||(a.sel=A,f(),S.pluck(A),e.onPick&&e.onPick(A))}let p=(A,M)=>o.pluck(A,e.cents(A),M,.4);function m(A){if(!i){if(n&&n.destroy(),A)try{localStorage.setItem(yf,"1")}catch{}n=fy(c,a),l.kind="flat",r=0,g(),f(),e.onView&&e.onView(l)}}async function b(){f();let A=null;try{A=localStorage.getItem(yf)}catch{}if(e.mode==="flat"||A&&e.mode!=="3d")m();else try{let M=await py(c,a,{force:e.mode==="3d",pick:x,moved:g,detail:_=>{l.detail=_},speed:_=>{l.fps=_,e.onView&&e.onView(l)},timed:(_,T)=>{l.ms=_,l.detail=T},tooSlow:()=>m(!0)});if(i)return M.destroy();n=M,l.kind="3d",g(),e.onView&&e.onView(l)}catch(M){l.why=M.message,m(/too slow/.test(M.message))}return u.remove(),l}let E=new ResizeObserver(g);E.observe(s);let S={info:l,get selected(){return a.sel},select(A){a.sel=A,f(),n&&n.draw()},pluck(A){o.pluck(A,e.cents(A)),n&&n.ring(A)},turned(A,M){a.turn[A]+=M*hy,o.bend(A,e.cents(A)),n&&(n.turning?n.turning(M):n.draw())},strum(){if(!n||r>performance.now())return 0;let A=n.strum(p);return r=performance.now()+(n.kind==="3d"?A:0),g(),setTimeout(()=>{i||g()},A+20),A},setText(A){t={...t,...A},u.textContent=t.loading,f()},hush:()=>o.hush(),goFlat:m,destroy(){i=!0,E.disconnect(),o.close(),n&&n.destroy(),s.replaceChildren()}};return S.ready=b(),S}return Cf(_y);})();
