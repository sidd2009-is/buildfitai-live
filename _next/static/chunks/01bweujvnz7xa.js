(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,29431,a=>{"use strict";let b,c;var d=a.i(43476),e=a.i(71645),f=a.i(75056),g=a.i(98903),h=a.i(38408),i=a.i(30297),j=a.i(31067),k=a.i(90072),l=k,m=k;let n=new m.VQ,o=new m.cE;class p extends m.Kx{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry",this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute("position",new m.ki([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute("uv",new m.ki([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(a){let b=this.attributes.instanceStart,c=this.attributes.instanceEnd;return void 0!==b&&(b.applyMatrix4(a),c.applyMatrix4(a),b.needsUpdate=!0),null!==this.boundingBox&&this.computeBoundingBox(),null!==this.boundingSphere&&this.computeBoundingSphere(),this}setPositions(a){let b;a instanceof Float32Array?b=a:Array.isArray(a)&&(b=new Float32Array(a));let c=new m.hC(b,6,1);return this.setAttribute("instanceStart",new m.Zq(c,3,0)),this.setAttribute("instanceEnd",new m.Zq(c,3,3)),this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(a,b=3){let c;a instanceof Float32Array?c=a:Array.isArray(a)&&(c=new Float32Array(a));let d=new m.hC(c,2*b,1);return this.setAttribute("instanceColorStart",new m.Zq(d,b,0)),this.setAttribute("instanceColorEnd",new m.Zq(d,b,b)),this}fromWireframeGeometry(a){return this.setPositions(a.attributes.position.array),this}fromEdgesGeometry(a){return this.setPositions(a.attributes.position.array),this}fromMesh(a){return this.fromWireframeGeometry(new m.nw(a.geometry)),this}fromLineSegments(a){let b=a.geometry;return this.setPositions(b.attributes.position.array),this}computeBoundingBox(){null===this.boundingBox&&(this.boundingBox=new m.VQ);let a=this.attributes.instanceStart,b=this.attributes.instanceEnd;void 0!==a&&void 0!==b&&(this.boundingBox.setFromBufferAttribute(a),n.setFromBufferAttribute(b),this.boundingBox.union(n))}computeBoundingSphere(){null===this.boundingSphere&&(this.boundingSphere=new m.L0),null===this.boundingBox&&this.computeBoundingBox();let a=this.attributes.instanceStart,b=this.attributes.instanceEnd;if(void 0!==a&&void 0!==b){let c=this.boundingSphere.center;this.boundingBox.getCenter(c);let d=0;for(let e=0,f=a.count;e<f;e++)o.fromBufferAttribute(a,e),d=Math.max(d,c.distanceToSquared(o)),o.fromBufferAttribute(b,e),d=Math.max(d,c.distanceToSquared(o));this.boundingSphere.radius=Math.sqrt(d),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}applyMatrix(a){return console.warn("THREE.LineSegmentsGeometry: applyMatrix() has been renamed to applyMatrix4()."),this.applyMatrix4(a)}}var q=k,r=a.i(8560),s=a.i(31497);class t extends q.Zg{constructor(a){super({type:"LineMaterial",uniforms:q.SP.clone(q.SP.merge([r.O.common,r.O.fog,{worldUnits:{value:1},linewidth:{value:1},resolution:{value:new q.wq(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}}])),vertexShader:`
				#include <common>
				#include <fog_pars_vertex>
				#include <logdepthbuf_pars_vertex>
				#include <clipping_planes_pars_vertex>

				uniform float linewidth;
				uniform vec2 resolution;

				attribute vec3 instanceStart;
				attribute vec3 instanceEnd;

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
						attribute vec4 instanceColorStart;
						attribute vec4 instanceColorEnd;
					#else
						varying vec3 vLineColor;
						attribute vec3 instanceColorStart;
						attribute vec3 instanceColorEnd;
					#endif
				#endif

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#ifdef USE_DASH

					uniform float dashScale;
					attribute float instanceDistanceStart;
					attribute float instanceDistanceEnd;
					varying float vLineDistance;

				#endif

				void trimSegment( const in vec4 start, inout vec4 end ) {

					// trim end segment so it terminates between the camera plane and the near plane

					// conservative estimate of the near plane
					float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
					float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column
					float nearEstimate = - 0.5 * b / a;

					float alpha = ( nearEstimate - start.z ) / ( end.z - start.z );

					end.xyz = mix( start.xyz, end.xyz, alpha );

				}

				void main() {

					#ifdef USE_COLOR

						vLineColor = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

					#endif

					#ifdef USE_DASH

						vLineDistance = ( position.y < 0.5 ) ? dashScale * instanceDistanceStart : dashScale * instanceDistanceEnd;
						vUv = uv;

					#endif

					float aspect = resolution.x / resolution.y;

					// camera space
					vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
					vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

					#ifdef WORLD_UNITS

						worldStart = start.xyz;
						worldEnd = end.xyz;

					#else

						vUv = uv;

					#endif

					// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
					// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
					// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
					// perhaps there is a more elegant solution -- WestLangley

					bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

					if ( perspective ) {

						if ( start.z < 0.0 && end.z >= 0.0 ) {

							trimSegment( start, end );

						} else if ( end.z < 0.0 && start.z >= 0.0 ) {

							trimSegment( end, start );

						}

					}

					// clip space
					vec4 clipStart = projectionMatrix * start;
					vec4 clipEnd = projectionMatrix * end;

					// ndc space
					vec3 ndcStart = clipStart.xyz / clipStart.w;
					vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

					// direction
					vec2 dir = ndcEnd.xy - ndcStart.xy;

					// account for clip-space aspect ratio
					dir.x *= aspect;
					dir = normalize( dir );

					#ifdef WORLD_UNITS

						// get the offset direction as perpendicular to the view vector
						vec3 worldDir = normalize( end.xyz - start.xyz );
						vec3 offset;
						if ( position.y < 0.5 ) {

							offset = normalize( cross( start.xyz, worldDir ) );

						} else {

							offset = normalize( cross( end.xyz, worldDir ) );

						}

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						float forwardOffset = dot( worldDir, vec3( 0.0, 0.0, 1.0 ) );

						// don't extend the line if we're rendering dashes because we
						// won't be rendering the endcaps
						#ifndef USE_DASH

							// extend the line bounds to encompass  endcaps
							start.xyz += - worldDir * linewidth * 0.5;
							end.xyz += worldDir * linewidth * 0.5;

							// shift the position of the quad so it hugs the forward edge of the line
							offset.xy -= dir * forwardOffset;
							offset.z += 0.5;

						#endif

						// endcaps
						if ( position.y > 1.0 || position.y < 0.0 ) {

							offset.xy += dir * 2.0 * forwardOffset;

						}

						// adjust for linewidth
						offset *= linewidth * 0.5;

						// set the world position
						worldPos = ( position.y < 0.5 ) ? start : end;
						worldPos.xyz += offset;

						// project the worldpos
						vec4 clip = projectionMatrix * worldPos;

						// shift the depth of the projected points so the line
						// segments overlap neatly
						vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
						clip.z = clipPose.z * clip.w;

					#else

						vec2 offset = vec2( dir.y, - dir.x );
						// undo aspect ratio adjustment
						dir.x /= aspect;
						offset.x /= aspect;

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						// endcaps
						if ( position.y < 0.0 ) {

							offset += - dir;

						} else if ( position.y > 1.0 ) {

							offset += dir;

						}

						// adjust for linewidth
						offset *= linewidth;

						// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
						offset /= resolution.y;

						// select end
						vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

						// back to clip space
						offset *= clip.w;

						clip.xy += offset;

					#endif

					gl_Position = clip;

					vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

					#include <logdepthbuf_vertex>
					#include <clipping_planes_vertex>
					#include <fog_vertex>

				}
			`,fragmentShader:`
				uniform vec3 diffuse;
				uniform float opacity;
				uniform float linewidth;

				#ifdef USE_DASH

					uniform float dashOffset;
					uniform float dashSize;
					uniform float gapSize;

				#endif

				varying float vLineDistance;

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#include <common>
				#include <fog_pars_fragment>
				#include <logdepthbuf_pars_fragment>
				#include <clipping_planes_pars_fragment>

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
					#else
						varying vec3 vLineColor;
					#endif
				#endif

				vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

					float mua;
					float mub;

					vec3 p13 = p1 - p3;
					vec3 p43 = p4 - p3;

					vec3 p21 = p2 - p1;

					float d1343 = dot( p13, p43 );
					float d4321 = dot( p43, p21 );
					float d1321 = dot( p13, p21 );
					float d4343 = dot( p43, p43 );
					float d2121 = dot( p21, p21 );

					float denom = d2121 * d4343 - d4321 * d4321;

					float numer = d1343 * d4321 - d1321 * d4343;

					mua = numer / denom;
					mua = clamp( mua, 0.0, 1.0 );
					mub = ( d1343 + d4321 * ( mua ) ) / d4343;
					mub = clamp( mub, 0.0, 1.0 );

					return vec2( mua, mub );

				}

				void main() {

					#include <clipping_planes_fragment>

					#ifdef USE_DASH

						if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

						if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

					#endif

					float alpha = opacity;

					#ifdef WORLD_UNITS

						// Find the closest points on the view ray and the line segment
						vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
						vec3 lineDir = worldEnd - worldStart;
						vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

						vec3 p1 = worldStart + lineDir * params.x;
						vec3 p2 = rayEnd * params.y;
						vec3 delta = p1 - p2;
						float len = length( delta );
						float norm = len / linewidth;

						#ifndef USE_DASH

							#ifdef USE_ALPHA_TO_COVERAGE

								float dnorm = fwidth( norm );
								alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

							#else

								if ( norm > 0.5 ) {

									discard;

								}

							#endif

						#endif

					#else

						#ifdef USE_ALPHA_TO_COVERAGE

							// artifacts appear on some hardware if a derivative is taken within a conditional
							float a = vUv.x;
							float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
							float len2 = a * a + b * b;
							float dlen = fwidth( len2 );

							if ( abs( vUv.y ) > 1.0 ) {

								alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

							}

						#else

							if ( abs( vUv.y ) > 1.0 ) {

								float a = vUv.x;
								float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
								float len2 = a * a + b * b;

								if ( len2 > 1.0 ) discard;

							}

						#endif

					#endif

					vec4 diffuseColor = vec4( diffuse, alpha );
					#ifdef USE_COLOR
						#ifdef USE_LINE_COLOR_ALPHA
							diffuseColor *= vLineColor;
						#else
							diffuseColor.rgb *= vLineColor;
						#endif
					#endif

					#include <logdepthbuf_fragment>

					gl_FragColor = diffuseColor;

					#include <tonemapping_fragment>
					#include <${s.f>=154?"colorspace_fragment":"encodings_fragment"}>
					#include <fog_fragment>
					#include <premultiplied_alpha_fragment>

				}
			`,clipping:!0}),this.isLineMaterial=!0,this.onBeforeCompile=function(){this.transparent?this.defines.USE_LINE_COLOR_ALPHA="1":delete this.defines.USE_LINE_COLOR_ALPHA},Object.defineProperties(this,{color:{enumerable:!0,get:function(){return this.uniforms.diffuse.value},set:function(a){this.uniforms.diffuse.value=a}},worldUnits:{enumerable:!0,get:function(){return"WORLD_UNITS"in this.defines},set:function(a){!0===a?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}},linewidth:{enumerable:!0,get:function(){return this.uniforms.linewidth.value},set:function(a){this.uniforms.linewidth.value=a}},dashed:{enumerable:!0,get:function(){return"USE_DASH"in this.defines},set(a){!!a!="USE_DASH"in this.defines&&(this.needsUpdate=!0),!0===a?this.defines.USE_DASH="":delete this.defines.USE_DASH}},dashScale:{enumerable:!0,get:function(){return this.uniforms.dashScale.value},set:function(a){this.uniforms.dashScale.value=a}},dashSize:{enumerable:!0,get:function(){return this.uniforms.dashSize.value},set:function(a){this.uniforms.dashSize.value=a}},dashOffset:{enumerable:!0,get:function(){return this.uniforms.dashOffset.value},set:function(a){this.uniforms.dashOffset.value=a}},gapSize:{enumerable:!0,get:function(){return this.uniforms.gapSize.value},set:function(a){this.uniforms.gapSize.value=a}},opacity:{enumerable:!0,get:function(){return this.uniforms.opacity.value},set:function(a){this.uniforms.opacity.value=a}},resolution:{enumerable:!0,get:function(){return this.uniforms.resolution.value},set:function(a){this.uniforms.resolution.value.copy(a)}},alphaToCoverage:{enumerable:!0,get:function(){return"USE_ALPHA_TO_COVERAGE"in this.defines},set:function(a){!!a!="USE_ALPHA_TO_COVERAGE"in this.defines&&(this.needsUpdate=!0),!0===a?(this.defines.USE_ALPHA_TO_COVERAGE="",this.extensions.derivatives=!0):(delete this.defines.USE_ALPHA_TO_COVERAGE,this.extensions.derivatives=!1)}}}),this.setValues(a)}}let u=s.f>=125?"uv1":"uv2",v=new l.$i,w=new l.cE,x=new l.cE,y=new l.$i,z=new l.$i,A=new l.$i,B=new l.cE,C=new l.nd,D=new l._i,E=new l.cE,F=new l.VQ,G=new l.L0,H=new l.$i;function I(a,b,d){return H.set(0,0,-b,1).applyMatrix4(a.projectionMatrix),H.multiplyScalar(1/H.w),H.x=c/d.width,H.y=c/d.height,H.applyMatrix4(a.projectionMatrixInverse),H.multiplyScalar(1/H.w),Math.abs(Math.max(H.x,H.y))}class J extends l.kE{constructor(a=new p,b=new t({color:0xffffff*Math.random()})){super(a,b),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let a=this.geometry,b=a.attributes.instanceStart,c=a.attributes.instanceEnd,d=new Float32Array(2*b.count);for(let a=0,e=0,f=b.count;a<f;a++,e+=2)w.fromBufferAttribute(b,a),x.fromBufferAttribute(c,a),d[e]=0===e?0:d[e-1],d[e+1]=d[e]+w.distanceTo(x);let e=new l.hC(d,2,1);return a.setAttribute("instanceDistanceStart",new l.Zq(e,1,0)),a.setAttribute("instanceDistanceEnd",new l.Zq(e,1,1)),this}raycast(a,d){let e,f,g=this.material.worldUnits,h=a.camera;null!==h||g||console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.');let i=void 0!==a.params.Line2&&a.params.Line2.threshold||0;b=a.ray;let j=this.matrixWorld,k=this.geometry,m=this.material;if(c=m.linewidth+i,null===k.boundingSphere&&k.computeBoundingSphere(),G.copy(k.boundingSphere).applyMatrix4(j),g)e=.5*c;else{let a=Math.max(h.near,G.distanceToPoint(b.origin));e=I(h,a,m.resolution)}if(G.radius+=e,!1!==b.intersectsSphere(G)){if(null===k.boundingBox&&k.computeBoundingBox(),F.copy(k.boundingBox).applyMatrix4(j),g)f=.5*c;else{let a=Math.max(h.near,F.distanceToPoint(b.origin));f=I(h,a,m.resolution)}F.expandByScalar(f),!1!==b.intersectsBox(F)&&(g?function(a,d){let e=a.matrixWorld,f=a.geometry,g=f.attributes.instanceStart,h=f.attributes.instanceEnd,i=Math.min(f.instanceCount,g.count);for(let f=0;f<i;f++){D.start.fromBufferAttribute(g,f),D.end.fromBufferAttribute(h,f),D.applyMatrix4(e);let i=new l.cE,j=new l.cE;b.distanceSqToSegment(D.start,D.end,j,i),j.distanceTo(i)<.5*c&&d.push({point:j,pointOnLine:i,distance:b.origin.distanceTo(j),object:a,face:null,faceIndex:f,uv:null,[u]:null})}}(this,d):function(a,d,e){let f=d.projectionMatrix,g=a.material.resolution,h=a.matrixWorld,i=a.geometry,j=i.attributes.instanceStart,k=i.attributes.instanceEnd,m=Math.min(i.instanceCount,j.count),n=-d.near;b.at(1,A),A.w=1,A.applyMatrix4(d.matrixWorldInverse),A.applyMatrix4(f),A.multiplyScalar(1/A.w),A.x*=g.x/2,A.y*=g.y/2,A.z=0,B.copy(A),C.multiplyMatrices(d.matrixWorldInverse,h);for(let d=0;d<m;d++){if(y.fromBufferAttribute(j,d),z.fromBufferAttribute(k,d),y.w=1,z.w=1,y.applyMatrix4(C),z.applyMatrix4(C),y.z>n&&z.z>n)continue;if(y.z>n){let a=y.z-z.z,b=(y.z-n)/a;y.lerp(z,b)}else if(z.z>n){let a=z.z-y.z,b=(z.z-n)/a;z.lerp(y,b)}y.applyMatrix4(f),z.applyMatrix4(f),y.multiplyScalar(1/y.w),z.multiplyScalar(1/z.w),y.x*=g.x/2,y.y*=g.y/2,z.x*=g.x/2,z.y*=g.y/2,D.start.copy(y),D.start.z=0,D.end.copy(z),D.end.z=0;let i=D.closestPointToPointParameter(B,!0);D.at(i,E);let m=l.rB.lerp(y.z,z.z,i),o=m>=-1&&m<=1,p=B.distanceTo(E)<.5*c;if(o&&p){D.start.fromBufferAttribute(j,d),D.end.fromBufferAttribute(k,d),D.start.applyMatrix4(h),D.end.applyMatrix4(h);let c=new l.cE,f=new l.cE;b.distanceSqToSegment(D.start,D.end,f,c),e.push({point:f,pointOnLine:c,distance:b.origin.distanceTo(f),object:a,face:null,faceIndex:d,uv:null,[u]:null})}}}(this,h,d))}}onBeforeRender(a){let b=this.material.uniforms;b&&b.resolution&&(a.getViewport(v),this.material.uniforms.resolution.value.set(v.z,v.w))}}class K extends p{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(a){let b=a.length-3,c=new Float32Array(2*b);for(let d=0;d<b;d+=3)c[2*d]=a[d],c[2*d+1]=a[d+1],c[2*d+2]=a[d+2],c[2*d+3]=a[d+3],c[2*d+4]=a[d+4],c[2*d+5]=a[d+5];return super.setPositions(c),this}setColors(a,b=3){let c=a.length-b,d=new Float32Array(2*c);if(3===b)for(let e=0;e<c;e+=b)d[2*e]=a[e],d[2*e+1]=a[e+1],d[2*e+2]=a[e+2],d[2*e+3]=a[e+3],d[2*e+4]=a[e+4],d[2*e+5]=a[e+5];else for(let e=0;e<c;e+=b)d[2*e]=a[e],d[2*e+1]=a[e+1],d[2*e+2]=a[e+2],d[2*e+3]=a[e+3],d[2*e+4]=a[e+4],d[2*e+5]=a[e+5],d[2*e+6]=a[e+6],d[2*e+7]=a[e+7];return super.setColors(d,b),this}fromLine(a){let b=a.geometry;return this.setPositions(b.attributes.position.array),this}}class L extends J{constructor(a=new K,b=new t({color:0xffffff*Math.random()})){super(a,b),this.isLine2=!0,this.type="Line2"}}let M=e.forwardRef(function({points:a,color:b=0xffffff,vertexColors:c,linewidth:d,lineWidth:f,segments:g,dashed:i,...l},m){var n,o;let q=(0,h.f)(a=>a.size),r=e.useMemo(()=>g?new J:new L,[g]),[s]=e.useState(()=>new t),u=(null==c||null==(n=c[0])?void 0:n.length)===4?4:3,v=e.useMemo(()=>{let d=g?new p:new K,e=a.map(a=>{let b=Array.isArray(a);return a instanceof k.cE||a instanceof k.$i?[a.x,a.y,a.z]:a instanceof k.wq?[a.x,a.y,0]:b&&3===a.length?[a[0],a[1],a[2]]:b&&2===a.length?[a[0],a[1],0]:a});if(d.setPositions(e.flat()),c){b=0xffffff;let a=c.map(a=>a instanceof k.Es?a.toArray():a);d.setColors(a.flat(),u)}return d},[a,g,c,u]);return e.useLayoutEffect(()=>{r.computeLineDistances()},[a,r]),e.useLayoutEffect(()=>{i?s.defines.USE_DASH="":delete s.defines.USE_DASH,s.needsUpdate=!0},[i,s]),e.useEffect(()=>()=>{v.dispose(),s.dispose()},[v]),e.createElement("primitive",(0,j.f)({object:r,ref:m},l),e.createElement("primitive",{object:v,attach:"geometry"}),e.createElement("primitive",(0,j.f)({object:s,attach:"material",color:b,vertexColors:!!c,resolution:[q.width,q.height],linewidth:null!=(o=null!=d?d:f)?o:1,dashed:i,transparent:4===u},l)))});var N=a.i(94e3),O=a.i(39278),P=a.i(44565);function Q(a,b,c){if(a<=b)return 0;if(a>=c)return 1;let d=(a-b)/(c-b);return d*d*(3-2*d)}function R(a,b,c,d){return[a-c/2,-(b-d/2)]}function S({seg:a,plotW:b,plotD:c,baseY:f,wallH:g,wallColor:h,scaleY:i,opacity:j=1}){let l=(0,e.useMemo)(()=>(function(a,b){let c=a.end-a.start,d=new k.Ow;for(let e of(d.moveTo(0,0),d.lineTo(c,0),d.lineTo(c,b),d.lineTo(0,b),d.closePath(),a.openings)){let f=Math.max(.08,e.start-a.start),g=Math.min(c-.08,e.end-a.start),h=Math.max(0,e.sillFt),i=Math.min(b-.25,e.sillFt+e.heightFt);if(g-f<.2||i-h<.2)continue;let j=new k.pB;j.moveTo(f,h),j.lineTo(g,h),j.lineTo(g,i),j.lineTo(f,i),j.closePath(),d.holes.push(j)}let e=new k.Jy(d,{depth:a.thicknessFt,bevelEnabled:!1});return e.translate(0,0,-a.thicknessFt/2),e})(a,g),[a,g]);if((0,e.useEffect)(()=>()=>l.dispose(),[l]),i<=.005||j<=.02)return null;let m="x"===a.axis,[n,o]=m?R(a.start,a.coord,b,c):R(a.coord,a.start,b,c),p=m?0:Math.PI/2;return(0,d.jsx)("mesh",{geometry:l,position:[n,f,o],rotation:[0,p,0],scale:[1,i,1],castShadow:j>.5,receiveShadow:!0,children:(0,d.jsx)("meshStandardMaterial",{color:h,roughness:.85,metalness:.02,transparent:j<.99,opacity:j})})}function T({seg:a,plotW:b,plotD:c,baseY:e,nightMode:f,fittingsFactor:g}){if(g<=.01||0===a.openings.length)return null;let h="x"===a.axis,[i,j]=h?R(a.start,a.coord,b,c):R(a.coord,a.start,b,c),k=h?0:Math.PI/2;return(0,d.jsx)("group",{position:[i,e,j],rotation:[0,k,0],children:a.openings.map((b,c)=>{let e=b.end-b.start,h=b.start-a.start+e/2,i=b.sillFt+b.heightFt/2,j=a.thicknessFt+.09;if("door"===b.kind){let f=a.isExterior&&e>=3.2;return(0,d.jsxs)("group",{position:[h,i,0],scale:[1,g,1],children:[(0,d.jsxs)("mesh",{castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[e+.14,b.heightFt+.1,.72*j]}),(0,d.jsx)("meshStandardMaterial",{color:"#2D2723",roughness:.62,metalness:.18})]}),(0,d.jsxs)("mesh",{castShadow:!0,position:[0,-.02,0],children:[(0,d.jsx)("boxGeometry",{args:[e-.12,b.heightFt-.08,.85*j]}),(0,d.jsx)("meshStandardMaterial",{color:f?"#72432A":"#8A5B3E",roughness:.55,metalness:.05})]}),f&&(0,d.jsxs)("mesh",{position:[.28*e,.05,.48*j],children:[(0,d.jsx)("boxGeometry",{args:[.1,1.5,.1]}),(0,d.jsx)("meshStandardMaterial",{color:"#D4A657",roughness:.28,metalness:.8})]})]},c)}return(0,d.jsxs)("group",{position:[h,i,0],scale:[g,g,1],children:[a.isExterior&&(0,d.jsxs)("mesh",{position:[0,-b.heightFt/2-.08,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[e+.5,.16,a.thicknessFt+.35]}),(0,d.jsx)("meshStandardMaterial",{color:"#3E3B38",roughness:.72})]}),(0,d.jsxs)("mesh",{children:[(0,d.jsx)("boxGeometry",{args:[e+.08,b.heightFt+.08,.75*j]}),(0,d.jsx)("meshStandardMaterial",{color:"#2A2E33",roughness:.52,metalness:.38})]}),(0,d.jsxs)("mesh",{children:[(0,d.jsx)("boxGeometry",{args:[Math.max(.2,e-.22),Math.max(.2,b.heightFt-.22),.84*j]}),(0,d.jsx)("meshStandardMaterial",{color:f?"#FFD99B":"#84A7BC",emissive:f?"#FFA84D":"#000000",emissiveIntensity:1.55*!!f,roughness:.12,metalness:.32})]}),e>=3.2&&(0,d.jsxs)("mesh",{children:[(0,d.jsx)("boxGeometry",{args:[.1,b.heightFt-.1,.9*j]}),(0,d.jsx)("meshStandardMaterial",{color:"#2A2E33",roughness:.5,metalness:.4})]})]},c)})})}function U({room:a,plotW:b,plotD:c,baseY:f,visibleF:g,nightMode:h}){if(g<=.02)return null;let[i,j]=R(a.x+a.w/2,a.y+a.d/2,b,c);if("living"===a.type)return(0,d.jsxs)("group",{position:[i,f+.12,j],scale:[g,g,g],children:[(0,d.jsxs)("mesh",{position:[0,.03,0],receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[Math.min(a.w-2.2,8.5),.06,Math.min(a.d-2.2,6.2)]}),(0,d.jsx)("meshStandardMaterial",{color:"#D9CEBF",roughness:.95})]}),(0,d.jsxs)("group",{position:[-1.4,.75,1.3],children:[(0,d.jsxs)("mesh",{castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[5.4,1.2,2.3]}),(0,d.jsx)("meshStandardMaterial",{color:"#C8B9A6",roughness:.88})]}),(0,d.jsxs)("mesh",{position:[0,.85,.85],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[5.4,1.15,.58]}),(0,d.jsx)("meshStandardMaterial",{color:"#B5A48F",roughness:.88})]}),(0,d.jsxs)("mesh",{position:[-1.8,.8,.35],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.9,.85,.35]}),(0,d.jsx)("meshStandardMaterial",{color:"#B85A3A",roughness:.85})]}),(0,d.jsxs)("mesh",{position:[1.7,.8,.35],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.9,.85,.35]}),(0,d.jsx)("meshStandardMaterial",{color:"#4E6352",roughness:.85})]})]}),(0,d.jsxs)("mesh",{position:[-3.2,.65,-.8],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[2,1.05,2.6]}),(0,d.jsx)("meshStandardMaterial",{color:"#C2B29E",roughness:.88})]}),(0,d.jsxs)("mesh",{position:[-.2,.62,-.5],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[2.9,.42,1.65]}),(0,d.jsx)("meshStandardMaterial",{color:"#7C5438",roughness:.55})]}),(0,d.jsxs)("mesh",{position:[a.w/2-2.1,.75,-.2],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[1.1,1.25,4.4]}),(0,d.jsx)("meshStandardMaterial",{color:"#5A3D2B",roughness:.58})]}),(0,d.jsxs)("mesh",{position:[a.w/2-2,2.35,-.2],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.16,2.1,3.8]}),(0,d.jsx)("meshStandardMaterial",{color:"#1A1E22",emissive:h?"#4F789E":"#000000",emissiveIntensity:.65*!!h,roughness:.22})]}),(0,d.jsxs)("group",{position:[1.8,0,1.5],children:[(0,d.jsxs)("mesh",{position:[0,2.2,0],children:[(0,d.jsx)("cylinderGeometry",{args:[.06,.08,4.4,6]}),(0,d.jsx)("meshStandardMaterial",{color:"#3A342E",metalness:.5})]}),(0,d.jsxs)("mesh",{position:[0,4.4,0],children:[(0,d.jsx)("cylinderGeometry",{args:[.45,.62,.9,10]}),(0,d.jsx)("meshStandardMaterial",{color:"#FFF0D2",emissive:"#FFB866",emissiveIntensity:h?2.2:.45})]})]}),(0,d.jsxs)("group",{position:[-3.3,0,-2.8],children:[(0,d.jsxs)("mesh",{position:[0,.65,0],castShadow:!0,children:[(0,d.jsx)("cylinderGeometry",{args:[.42,.34,1.3,8]}),(0,d.jsx)("meshStandardMaterial",{color:"#D5B89E",roughness:.8})]}),(0,d.jsxs)("mesh",{position:[0,2,0],castShadow:!0,children:[(0,d.jsx)("dodecahedronGeometry",{args:[.85,0]}),(0,d.jsx)("meshStandardMaterial",{color:"#4D6E49",roughness:.85})]})]})]});if("bedroom"===a.type){let b=Math.min(5.6,a.w-2.6),c=Math.min(6.4,a.d-2.8);return(0,d.jsxs)("group",{position:[i,f+.12,j],scale:[g,g,g],children:[(0,d.jsxs)("mesh",{position:[0,.55,0],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[b,1.1,c]}),(0,d.jsx)("meshStandardMaterial",{color:"#735139",roughness:.62})]}),(0,d.jsxs)("mesh",{position:[0,1.28,.1],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[b-.3,.55,c-.5]}),(0,d.jsx)("meshStandardMaterial",{color:"#EFEAE2",roughness:.92})]}),(0,d.jsxs)("mesh",{position:[0,1.56,-(.18*c)],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[b-.25,.12,.42*c]}),(0,d.jsx)("meshStandardMaterial",{color:"#B85A3A",roughness:.9})]}),(0,d.jsxs)("mesh",{position:[0,1.9,c/2-.18],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[b+.3,2.4,.32]}),(0,d.jsx)("meshStandardMaterial",{color:"#593E2B",roughness:.6})]}),(0,d.jsxs)("mesh",{position:[-(.23*b),1.66,c/2-1],children:[(0,d.jsx)("boxGeometry",{args:[1.45,.38,.95]}),(0,d.jsx)("meshStandardMaterial",{color:"#FCFBF8",roughness:.92})]}),(0,d.jsxs)("mesh",{position:[.23*b,1.66,c/2-1],children:[(0,d.jsx)("boxGeometry",{args:[1.45,.38,.95]}),(0,d.jsx)("meshStandardMaterial",{color:"#FCFBF8",roughness:.92})]})]})}return"dining"===a.type?(0,d.jsxs)("group",{position:[i,f+.12,j],scale:[g,g,g],children:[(0,d.jsxs)("mesh",{position:[0,1.4,0],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[5,.25,2.8]}),(0,d.jsx)("meshStandardMaterial",{color:"#6D4A31",roughness:.5})]}),[-1.6,0,1.6].map(a=>(0,d.jsxs)(e.default.Fragment,{children:[(0,d.jsxs)("mesh",{position:[a,.95,1.75],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.95,1.4,.85]}),(0,d.jsx)("meshStandardMaterial",{color:"#A8957E",roughness:.85})]}),(0,d.jsxs)("mesh",{position:[a,.95,-1.75],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.95,1.4,.85]}),(0,d.jsx)("meshStandardMaterial",{color:"#A8957E",roughness:.85})]})]},a))]}):"kitchen"===a.type?(0,d.jsxs)("group",{position:[i,f+.12,j],scale:[g,g,g],children:[(0,d.jsxs)("mesh",{position:[0,1.35,a.d/2-1.3],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[Math.max(2.5,a.w-1.6),2.7,1.9]}),(0,d.jsx)("meshStandardMaterial",{color:"#E6DFD3",roughness:.65})]}),(0,d.jsxs)("mesh",{position:[0,2.75,a.d/2-1.3],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[Math.max(2.6,a.w-1.5),.18,2.05]}),(0,d.jsx)("meshStandardMaterial",{color:"#2D3135",roughness:.35})]})]}):null}function V({position:a,scale:b=1,visibleFactor:c}){if(c<=.01)return null;let e=b*c;return(0,d.jsxs)("group",{position:a,scale:[e,e,e],children:[(0,d.jsxs)("mesh",{position:[0,1.8,0],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("cylinderGeometry",{args:[.22,.34,3.6,7]}),(0,d.jsx)("meshStandardMaterial",{color:"#6D513C",roughness:.9})]}),(0,d.jsxs)("mesh",{position:[0,4.4,0],castShadow:!0,children:[(0,d.jsx)("dodecahedronGeometry",{args:[1.9,0]}),(0,d.jsx)("meshStandardMaterial",{color:"#4D6B4A",roughness:.86})]}),(0,d.jsxs)("mesh",{position:[1,3.9,.7],castShadow:!0,children:[(0,d.jsx)("dodecahedronGeometry",{args:[1.25,0]}),(0,d.jsx)("meshStandardMaterial",{color:"#5F7E58",roughness:.86})]}),(0,d.jsxs)("mesh",{position:[-.9,4.8,-.6],castShadow:!0,children:[(0,d.jsx)("dodecahedronGeometry",{args:[1.15,0]}),(0,d.jsx)("meshStandardMaterial",{color:"#3F5C3D",roughness:.88})]})]})}function W({progress:a,cameraResetKey:b,scene:c,enableZoom:f}){var j;let{camera:l,size:m}=(0,h.f)(),n=(0,e.useRef)(null),o=(0,e.useRef)(!1),p=(0,e.useMemo)(()=>new k.cE,[]),q=(0,e.useMemo)(()=>new k.cE,[]),r=(0,e.useRef)(a),s=(0,e.useRef)(b),t=Math.max(0,(c.floors.length-1)*7.5),u=Math.max(c.plot.w,c.plot.d)/50,[v,w]="W"===(j=c.plot.facing)?[-1,-.78]:"N"===j?[.72,-1]:"S"===j?[.72,1]:[1,-.78],x=m.width/Math.max(1,m.height),y=x<1.35?Math.min(2.05,1.38/Math.max(.6,x)):1.15,z=c.floors[0]?.rooms.find(a=>"living"===a.type)??c.floors[0]?.rooms[0],[A,B]=z?R(z.x+z.w/2,z.y+z.d/2,c.plot.w,c.plot.d):[0,0],C=(0,e.useMemo)(()=>[{pos:[44*v*u*y,36*u*y+.6*t,44*w*u*y],look:[0,0,0]},{pos:[40*v*u*y,33*u*y+.5*t,38*w*u*y],look:[0,.5,0]},{pos:[42*v*u*y,22*u*y+.6*t,40*w*u*y],look:[0,2,0]},{pos:[40*v*u*y,20*u*y+.9*t,38*w*u*y],look:[0,4.8+.35*t,0]},{pos:[39*v*u*y,19*u*y+t,37*w*u*y],look:[0,5.2+.4*t,0]},{pos:[42*v*u*y,22*u*y+1.1*t,36*w*u*y],look:[0,6.2+.45*t,0]},{pos:[40*v*u*y,17*u*y+ +t,34*w*u*y],look:[0,5.4+.4*t,0]},{pos:[38*v*u*y,15*u*y+.9*t,31*w*u*y],look:[0,5+.35*t,0]},{pos:[A+19*v,25.5,B+18*w],look:[A-1.5*v,2.2,B+2.5]}],[u,v,w,t,A,B,y]);return(0,g.f)((c,d)=>{let e=Math.abs(a-r.current)>.015,f=b!==s.current;if((e||f)&&(o.current=!1,r.current=a,s.current=b),o.current)return;let g=Math.max(0,Math.min(8,a)),h=Math.floor(g),i=Math.min(8,h+1),j=g-h,m=j*j*(3-2*j),t=C[h],u=C[i];p.set(k.rB.lerp(t.pos[0],u.pos[0],m),k.rB.lerp(t.pos[1],u.pos[1],m),k.rB.lerp(t.pos[2],u.pos[2],m)),q.set(k.rB.lerp(t.look[0],u.look[0],m),k.rB.lerp(t.look[1],u.look[1],m),k.rB.lerp(t.look[2],u.look[2],m));let v=1-Math.exp(-(5.2*d));l.position.lerp(p,v),n.current&&(n.current.target.lerp(q,v),n.current.update())}),(0,d.jsx)(i.f,{ref:n,makeDefault:!0,enableDamping:!0,dampingFactor:.07,enableZoom:f,minDistance:10,maxDistance:130,minPolarAngle:.2,maxPolarAngle:Math.PI/2-.04,onStart:()=>{o.current=!0}})}function X({plotW:a,plotD:b,facing:c,plasterHex:e,accentHex:f,trimHex:g,paintF:h,fittingsF:i,nightMode:j}){let k="E"===c||"W"===c,l="E"===c?[a/2+6,-.02,0]:"W"===c?[-a/2-6,-.02,0]:"N"===c?[0,-.02,-b/2-6]:[0,-.02,b/2+6],m=k?[12,Math.max(160,3*b)]:[Math.max(160,3*a),12],n=Math.min(10,(k?b:a)*.28);return(0,d.jsxs)("group",{children:[(0,d.jsxs)("mesh",{rotation:[-Math.PI/2,0,0],position:l,receiveShadow:!0,children:[(0,d.jsx)("planeGeometry",{args:m}),(0,d.jsx)("meshStandardMaterial",{color:j?"#262D35":"#4E5154",roughness:.9})]}),Array.from({length:12}).map((a,b)=>{let c=-48+8.8*b,e=k?[l[0],.01,c]:[c,.01,l[2]];return(0,d.jsxs)("mesh",{rotation:[-Math.PI/2,0,0],position:e,children:[(0,d.jsx)("planeGeometry",{args:k?[.35,3.4]:[3.4,.35]}),(0,d.jsx)("meshStandardMaterial",{color:"#D8CFC0",roughness:.85})]},b)}),h>.01&&(0,d.jsxs)("group",{children:["S"!==c?(0,d.jsxs)("mesh",{position:[0,1.9*h,b/2-.25],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[a,3.8*h,.5]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}):(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)("mesh",{position:[-(n/2+(a-n)/4),1.9*h,b/2-.25],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[(a-n)/2,3.8*h,.5]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[n/2+(a-n)/4,1.9*h,b/2-.25],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[(a-n)/2,3.8*h,.5]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[0,1.85*h,b/2-.3],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[n-.6,3.5*h,.24]}),(0,d.jsx)("meshStandardMaterial",{color:g,roughness:.45,metalness:.55})]})]}),"N"!==c?(0,d.jsxs)("mesh",{position:[0,1.9*h,-b/2+.25],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[a,3.8*h,.5]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}):(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)("mesh",{position:[-(n/2+(a-n)/4),1.9*h,-b/2+.25],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[(a-n)/2,3.8*h,.5]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[n/2+(a-n)/4,1.9*h,-b/2+.25],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[(a-n)/2,3.8*h,.5]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[0,1.85*h,-b/2+.3],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[n-.6,3.5*h,.24]}),(0,d.jsx)("meshStandardMaterial",{color:g,roughness:.45,metalness:.55})]})]}),"W"!==c?(0,d.jsxs)("mesh",{position:[-a/2+.25,1.9*h,0],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.5,3.8*h,b]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}):(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)("mesh",{position:[-a/2+.25,1.9*h,b/4+n/4],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.5,3.8*h,(b-n)/2]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[-a/2+.25,1.9*h,-(b/4+n/4)],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.5,3.8*h,(b-n)/2]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[-a/2+.3,1.85*h,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.24,3.5*h,n-.6]}),(0,d.jsx)("meshStandardMaterial",{color:g,roughness:.45,metalness:.55})]})]}),"E"!==c?(0,d.jsxs)("mesh",{position:[a/2-.25,1.9*h,0],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.5,3.8*h,b]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}):(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)("mesh",{position:[a/2-.25,1.9*h,b/4+n/4],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.5,3.8*h,(b-n)/2]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),(0,d.jsxs)("mesh",{position:[a/2-.25,1.9*h,-(b/4+n/4)],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.5,3.8*h,(b-n)/2]}),(0,d.jsx)("meshStandardMaterial",{color:e,roughness:.85})]}),[-n/2,n/2].map((b,c)=>(0,d.jsxs)("group",{position:[a/2-.3,0,b],children:[(0,d.jsxs)("mesh",{position:[0,2.4*h,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[1.25,4.8*h,1.25]}),(0,d.jsx)("meshStandardMaterial",{color:f,roughness:.7})]}),i>.2&&(0,d.jsxs)("mesh",{position:[0,5,0],children:[(0,d.jsx)("boxGeometry",{args:[.55,.4,.55]}),(0,d.jsx)("meshStandardMaterial",{color:j?"#FFE4AD":"#F5F0E6",emissive:j?"#FFB454":"#000000",emissiveIntensity:2.4*!!j})]})]},c)),(0,d.jsxs)("mesh",{position:[a/2-.3,1.85*h,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.24,3.5*h,n-.8]}),(0,d.jsx)("meshStandardMaterial",{color:g,roughness:.45,metalness:.55})]}),Array.from({length:7}).map((b,c)=>(0,d.jsxs)("mesh",{position:[a/2-.16,1.85*h,-(.36*n)+.12*n*c],children:[(0,d.jsx)("boxGeometry",{args:[.1,3.1*h,.14]}),(0,d.jsx)("meshStandardMaterial",{color:"#6D4A32",roughness:.55})]},c))]})]})]})}function Y({scene:a,floorIndex:b,baseY:c,progress:f,nightMode:g,selectedRoomId:h,hideRoofForCutaway:i}){let{plot:j}=a,l=a.floors[b],m=l.heightFt,n=(0,O.D)(a.style.frontColour),o=b===a.floors.length-1,p=(0,e.useMemo)(()=>(0,N.y)(a,b),[a,b]),q=(0,e.useMemo)(()=>(0,N.L)(a,b),[a,b]),r=(0,e.useMemo)(()=>(0,N.J)(a,!0,b),[a,b]),s=l.rooms.find(a=>"stair"===a.type),t=Q(f,2.35+.12*b,3.25+.12*b),u=Q(f,3.35+.14*b,4.35+.14*b),v=Q(f,4.4+.12*b,5.35+.12*b),w=Q(f,5.4,6.25),x=Q(f,6.3,7.25),y=Q(f,6.6,7.8),z=(0,e.useMemo)(()=>{let a=new k.Es("#B46346"),b=new k.Es(n.plasterHex);return`#${a.lerp(b,w).getHexString()}`},[n.plasterHex,w]),A=i?Q(f,7.25,7.95):0,B=i?1-.56*A:1,C=Math.max(0,1-1.15*A);return(0,d.jsxs)("group",{children:[t>.01&&(0,d.jsx)("group",{children:q.map((a,e)=>{let[f,g]=R(a.x,a.y,j.w,j.d),h=m*t*B;return(0,d.jsxs)("mesh",{position:[f,c+h/2,g],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.8,h,.8]}),(0,d.jsx)("meshStandardMaterial",{color:w>.2?n.plasterHex:"#A7A29A",roughness:.82})]},`c-${b}-${e}`)})}),u>.01&&p.map(a=>(0,d.jsx)(S,{seg:a,plotW:j.w,plotD:j.d,baseY:c,wallH:m,wallColor:z,scaleY:u*B},a.id)),x>.01&&B>.85&&p.map(a=>(0,d.jsx)(T,{seg:a,plotW:j.w,plotD:j.d,baseY:c,nightMode:g,fittingsFactor:x},`op-${a.id}`)),v>.2&&l.rooms.filter(a=>"balcony"===a.type).map(a=>{let[b,e]=R(a.x+a.w/2,a.y+a.d/2,j.w,j.d);return(0,d.jsxs)("group",{position:[b,c+.15,e],children:[(0,d.jsxs)("mesh",{position:[a.w/2-.15,1.6,0],children:[(0,d.jsx)("boxGeometry",{args:[.16,3.1,a.d]}),(0,d.jsx)("meshStandardMaterial",{color:"#87ACC0",transparent:!0,opacity:.45,roughness:.12})]}),(0,d.jsxs)("mesh",{position:[a.w/2-.15,3.2,0],children:[(0,d.jsx)("boxGeometry",{args:[.26,.18,a.d+.1]}),(0,d.jsx)("meshStandardMaterial",{color:"#2D3136",metalness:.45,roughness:.35})]}),(0,d.jsxs)("mesh",{position:[0,1.6,-a.d/2+.15],children:[(0,d.jsx)("boxGeometry",{args:[a.w,3.1,.16]}),(0,d.jsx)("meshStandardMaterial",{color:"#87ACC0",transparent:!0,opacity:.45,roughness:.12})]}),(0,d.jsxs)("mesh",{position:[0,3.2,-a.d/2+.15],children:[(0,d.jsx)("boxGeometry",{args:[a.w+.1,.18,.26]}),(0,d.jsx)("meshStandardMaterial",{color:"#2D3136",metalness:.45,roughness:.35})]})]},`bal-${a.id}`)}),0===b&&l.rooms.map(a=>(0,d.jsx)(U,{room:a,plotW:j.w,plotD:j.d,baseY:c,visibleF:Math.max(i?y:0,h===a.id?.9:.45*x),nightMode:g},`furn-${a.id}`)),v>.01&&A<.92&&(0,d.jsxs)("group",{position:[0,(1-v)*4+4.5*A,0],children:[l.rooms.map(a=>{let[b,e]=R(a.x+a.w/2,a.y+a.d/2,j.w,j.d);if("sitout"===a.type&&o){let f=Math.max(3,Math.floor(a.d/1.7));return(0,d.jsxs)("group",{position:[b,c+m+.34,e],children:[(0,d.jsxs)("mesh",{position:[0,0,-a.d/2+.3],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[a.w+.4,.68,.65]}),(0,d.jsx)("meshStandardMaterial",{color:w>.1?n.trimHex:"#9E9990",roughness:.7})]}),(0,d.jsxs)("mesh",{position:[a.w/2-.3,0,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.65,.68,a.d+.4]}),(0,d.jsx)("meshStandardMaterial",{color:w>.1?n.trimHex:"#9E9990",roughness:.7})]}),Array.from({length:f}).map((b,c)=>(0,d.jsxs)("mesh",{position:[0,.06,-a.d/2+.9+c*((a.d-1.8)/Math.max(1,f-1))],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[Math.max(1,a.w-.6),.3,.3]}),(0,d.jsx)("meshStandardMaterial",{color:w>.1?"#7B4F33":"#9E9990",roughness:.62})]},c))]},`roof-${a.id}`)}return(0,d.jsxs)("mesh",{position:[b,c+m+.34,e],castShadow:C>.5,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[a.w+.85,.68,a.d+.85]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.plasterHex:"#A9A49C",roughness:.8,transparent:C<.98,opacity:C})]},`slab-${a.id}`)}),o&&(()=>{let[a,b]=R(r.cx,r.cy,j.w,j.d),e=r.width+.9,f=r.depth+.9;return(0,d.jsxs)("group",{position:[a,c+m+.68+.95,b],children:[(0,d.jsxs)("mesh",{position:[0,0,f/2-.22],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[e,1.9,.44]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.plasterHex:"#A39E96",transparent:C<.98,opacity:C})]}),(0,d.jsxs)("mesh",{position:[0,0,-f/2+.22],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[e,1.9,.44]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.plasterHex:"#A39E96",transparent:C<.98,opacity:C})]}),(0,d.jsxs)("mesh",{position:[e/2-.22,0,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.44,1.9,f]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.plasterHex:"#A39E96",transparent:C<.98,opacity:C})]}),(0,d.jsxs)("mesh",{position:[-e/2+.22,0,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.44,1.9,f]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.plasterHex:"#A39E96",transparent:C<.98,opacity:C})]}),(0,d.jsxs)("mesh",{position:[e/2+.06,.72,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[.26,.48,f+.2]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.accentHex:"#8A847C",transparent:C<.98,opacity:C})]})]})})(),o&&s&&A<.4&&(()=>{let[a,b]=R(s.x+s.w/2,s.y+s.d/2,j.w,j.d),e=Math.max(4,s.w),f=Math.max(4,s.d);return(0,d.jsxs)("group",{position:[a,c+m+.68,b],children:[(0,d.jsxs)("mesh",{position:[0,3.6,0],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[e,7.2,f]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.plasterHex:"#A7A29A",roughness:.82})]}),(0,d.jsxs)("mesh",{position:[0,7.45,0],castShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[e+.9,.5,f+.9]}),(0,d.jsx)("meshStandardMaterial",{color:w>.15?n.accentHex:"#8A847C",roughness:.72})]}),(0,d.jsxs)("mesh",{position:[0,9.1,0],castShadow:!0,children:[(0,d.jsx)("cylinderGeometry",{args:[1.5,1.5,2.8,16]}),(0,d.jsx)("meshStandardMaterial",{color:"#2E3236",roughness:.55})]})]})})()]})]})}function Z({scene:a,progress:b,nightMode:c,selectedRoomId:f,maxVisibleFloor:g}){let{plot:h}=a,i=(0,O.D)(a.style.frontColour),j=a.floors[0],k=Q(b,.35,1.15),l=Q(b,1.4,2.25),m=Q(b,3.35,4.35),n=Q(b,5.4,6.25),o=Q(b,6.3,7.25),p=(0,e.useMemo)(()=>null===g?a.floors:a.floors.filter((a,b)=>b<=g),[a.floors,g]),q=(0,e.useMemo)(()=>{let b=[],c=2;for(let d=0;d<a.floors.length;d++)b.push(c),c+=a.floors[d].heightFt+.68;return b},[a.floors]),r=(0,e.useMemo)(()=>[[-h.w/2,.08,h.d/2],[h.w/2,.08,h.d/2],[h.w/2,.08,-h.d/2],[-h.w/2,.08,-h.d/2],[-h.w/2,.08,h.d/2]],[h.w,h.d]),s=(0,e.useMemo)(()=>"E"===h.facing?[[R(h.w-2.6,5.5,h.w,h.d)[0],0,R(h.w-2.6,5.5,h.w,h.d)[1]],[R(h.w-2.6,h.d-4.5,h.w,h.d)[0],0,R(h.w-2.6,h.d-4.5,h.w,h.d)[1]]]:"N"===h.facing?[[R(4.2,h.d-2.8,h.w,h.d)[0],0,R(4.2,h.d-2.8,h.w,h.d)[1]],[R(h.w-4.2,h.d-2.8,h.w,h.d)[0],0,R(h.w-4.2,h.d-2.8,h.w,h.d)[1]]]:[[R(2.8,4.5,h.w,h.d)[0],0,R(2.8,4.5,h.w,h.d)[1]],[R(h.w-2.8,h.d-4.5,h.w,h.d)[0],0,R(h.w-2.8,h.d-4.5,h.w,h.d)[1]]],[h.facing,h.w,h.d]),t=(0,e.useMemo)(()=>(0,N.J)(a,!0,0),[a]),u=1===p.length&&b>7.15;return(0,d.jsxs)("group",{children:[(0,d.jsxs)("mesh",{rotation:[-Math.PI/2,0,0],position:[0,-.05,0],receiveShadow:!0,children:[(0,d.jsx)("planeGeometry",{args:[280,280]}),(0,d.jsx)("meshStandardMaterial",{color:c?"#131A24":"#E8EDF1",roughness:.95})]}),(0,d.jsx)(X,{plotW:h.w,plotD:h.d,facing:h.facing,plasterHex:i.plasterHex,accentHex:i.accentHex,trimHex:i.trimHex,paintF:n,fittingsF:o,nightMode:c}),(0,d.jsxs)("mesh",{rotation:[-Math.PI/2,0,0],position:[0,.01,0],receiveShadow:!0,children:[(0,d.jsx)("planeGeometry",{args:[h.w,h.d]}),(0,d.jsx)("meshStandardMaterial",{color:c?"#1B2E26":n>.2?"#C2D3C5":"#CFD7DE",roughness:.94})]}),(0,d.jsx)(M,{points:r,color:c?"#CBD5E1":"#0F172A",lineWidth:1.8,dashed:!0,dashSize:1.2,gapSize:.8}),k>.01&&(0,d.jsx)("group",{position:[0,.14,0],children:j.rooms.map(a=>{let[b,e]=R(a.x,a.y,h.w,h.d),[g,i]=R(a.x+a.w,a.y+a.d,h.w,h.d),j=f===a.id;return(0,d.jsxs)("group",{children:[(0,d.jsx)(M,{points:[[b,0,e],[g,0,e],[g,0,i],[b,0,i],[b,0,e]],color:j?"#0F766E":c?"#5EEAD4":"#0F3A5C",lineWidth:j?3.2:1.9,transparent:!0,opacity:k*(m>.9?.22:.95)}),j&&(0,d.jsxs)("mesh",{rotation:[-Math.PI/2,0,0],position:[(b+g)/2,2*l+.16,(e+i)/2],children:[(0,d.jsx)("planeGeometry",{args:[Math.max(.5,a.w-.35),Math.max(.5,a.d-.35)]}),(0,d.jsx)("meshBasicMaterial",{color:"#0F766E",transparent:!0,opacity:.24})]})]},a.id)})}),l>.01&&j.rooms.map(a=>{let[b,c]=R(a.x+a.w/2,a.y+a.d/2,h.w,h.d),e=(0,N.E)(a.type);return(0,d.jsxs)("group",{children:[(0,d.jsxs)("mesh",{position:[b,2*l/2,c],castShadow:!0,receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[a.w+.45,2*l,a.d+.45]}),(0,d.jsx)("meshStandardMaterial",{color:n>.1?"#77726B":"#9E978E",roughness:.9})]}),(0,d.jsxs)("mesh",{position:[b,2*l+.05,c],receiveShadow:!0,children:[(0,d.jsx)("boxGeometry",{args:[a.w+.2,.12,a.d+.2]}),(0,d.jsx)("meshStandardMaterial",{color:e?"#CCC3B5":"#E5DDD0",roughness:.82})]})]},`plinth-${a.id}`)}),p.map((e,h)=>(0,d.jsx)(Y,{scene:a,floorIndex:h,baseY:q[h],progress:b,nightMode:c,selectedRoomId:f,hideRoofForCutaway:u&&0===h||null!==g&&h===g&&b>7.2},`floor-${e.level}`)),c&&(0,d.jsx)("pointLight",{position:[R("W"===h.facing?t.minX-2:t.maxX+2,t.cy,h.w,h.d)[0],8.5,R(t.cx,"N"===h.facing?t.maxY+2:t.minY-2,h.w,h.d)[1]],color:"#FFB866",intensity:26,distance:30,decay:2}),s.map((a,b)=>(0,d.jsx)(V,{position:a,scale:0===b?.95:.72,visibleFactor:o},`tree-${b}`))]})}class $ extends e.Component{constructor(a){super(a),this.state={hasError:!1}}static getDerivedStateFromError(){return{hasError:!0}}render(){return this.state.hasError?this.props.fallback:this.props.children}}function _({onRegisterCapture:a}){let{gl:b,scene:c,camera:d}=(0,h.f)();return(0,e.useEffect)(()=>{if(a)return a(()=>{try{b.render(c,d);let a=b.domElement;if(!a||0===a.width||0===a.height)return null;let e=Math.min(1,640/a.width),f=document.createElement("canvas");f.width=Math.max(1,Math.round(a.width*e)),f.height=Math.max(1,Math.round(a.height*e));let g=f.getContext("2d");if(!g)return a.toDataURL("image/jpeg",.78);return g.drawImage(a,0,0,f.width,f.height),f.toDataURL("image/jpeg",.8)}catch{return null}}),()=>a(null)},[b,c,d,a]),null}function aa({scene:a,progress:b,nightMode:c,cameraResetKey:g=0,selectedRoomId:h=null,enableZoom:i=!1,maxVisibleFloor:j=null,onRegisterCapture:k}){let[l]=(0,e.useState)(()=>(function(){try{let a=document.createElement("canvas");return!!(window.WebGLRenderingContext&&(a.getContext("webgl2")||a.getContext("webgl")))}catch{return!1}})()),m=(0,d.jsxs)("div",{className:"w-full h-full flex flex-col items-center justify-center p-6 bg-[var(--paper-muted)] text-center",children:[(0,d.jsx)("div",{className:"w-full max-w-[300px] shadow-md rounded-lg overflow-hidden border border-[var(--line)]",children:(0,d.jsx)(P.I,{scene:a,variant:"blueprint",selectedRoomId:h})}),(0,d.jsx)("p",{className:"mt-4 text-xs font-mono uppercase tracking-wider text-[var(--ink-muted)]",children:"2D Blueprint fallback · WebGL unavailable on this device"})]});return l?(0,d.jsx)($,{fallback:m,children:(0,d.jsxs)(f.f,{shadows:!0,dpr:[1,1.5],camera:{fov:36,near:.5,far:380,position:[38,34,-34]},gl:{antialias:!0,powerPreference:"default",preserveDrawingBuffer:!0},className:"w-full h-full touch-pan-y",role:"img","aria-label":`Interactive 3D model of a ${a.plot.w} by ${a.plot.d} foot ${a.floors.length}-floor ${a.plot.facing}-facing house`,children:[(0,d.jsx)("color",{attach:"background",args:[c?"#0D1520":"#DCE4EC"]}),(0,d.jsx)("fog",{attach:"fog",args:[c?"#0D1520":"#DCE4EC",72,200]}),(0,d.jsx)("hemisphereLight",{args:c?["#4C688C","#131922",.55]:["#FFFFFF","#C6D0DA",.9]}),(0,d.jsx)("directionalLight",{position:c?[-22,32,-20]:[36,48,-28],intensity:c?.58:2.15,color:c?"#9AB8DC":"#FFF3DE",castShadow:!0,"shadow-mapSize-width":1024,"shadow-mapSize-height":1024,"shadow-camera-left":-45,"shadow-camera-right":45,"shadow-camera-top":45,"shadow-camera-bottom":-45,"shadow-camera-near":5,"shadow-camera-far":170,"shadow-bias":-5e-4}),(0,d.jsx)("directionalLight",{position:[-24,18,28],intensity:c?.25:.45,color:c?"#617FA6":"#DCE7F2"}),(0,d.jsx)(W,{progress:b,cameraResetKey:g,scene:a,enableZoom:i}),(0,d.jsx)(Z,{scene:a,progress:b,nightMode:c,selectedRoomId:h,maxVisibleFloor:j}),(0,d.jsx)(_,{onRegisterCapture:k})]})}):m}a.s(["HouseScene3D",0,aa,"default",0,aa],29431)},92139,function(a){a.n(a.i(29431))}]);