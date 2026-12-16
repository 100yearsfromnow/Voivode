// Shared terrain surface: match the actual triangles of Three.js PlaneGeometry.
export const terrainSize = 75;
export const terrainSegments = 48;
export function terrainVertex(x,z)
{
    return 0.27*Math.sin(x*.48)*Math.cos(z*.28)+0.72*Math.min(1,Math.abs(x)/5)**2+Math.max(0,-z-13)*.12;
}
export function terrainHeight(x,z)
{
    const step=terrainSize/terrainSegments, half=terrainSize/2;
    const u=Math.max(0,Math.min(terrainSegments,(x+half)/step));
    const v=Math.max(0,Math.min(terrainSegments,(z+half)/step));
    const i=Math.min(terrainSegments-1,Math.floor(u)), j=Math.min(terrainSegments-1,Math.floor(v));
    const a=u-i,b=v-j, x0=i*step-half,z0=j*step-half;
    const h00=terrainVertex(x0,z0),h10=terrainVertex(x0+step,z0);
    const h01=terrainVertex(x0,z0+step),h11=terrainVertex(x0+step,z0+step);
    return a+b<=1 ? h00+(h10-h00)*a+(h01-h00)*b : h11+(h01-h11)*(1-a)+(h10-h11)*(1-b);
}
