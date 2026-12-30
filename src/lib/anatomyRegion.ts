export const MUSCLE_REGION_GLSL = `float region(float px,float y,float z,float nz){
float x=abs(px);
float b=.131+max(0.,1.2-y)*.3;
if(y>1.44){if(z<-.035&&y<1.53&&x<.07-(y-1.44)*.35){return 3.;}return 0.;}
if(x>b&&y>.93&&y<1.415){
if(y>1.235+max(0.,x-.17)*-.4&&y>1.225){return 2.;}
if(y>1.115){if(z+.06+nz*.02>0.){return 4.;}return 5.;}
if(y>.945){return 6.;}
return 0.;}
if(x>.2&&y<.98){return 0.;}
if(y>1.385-x*.12){if(z>-.025&&x<.06){return 0.;}return 3.;}
float back=-.035-z-nz*.03;
if(y>.985){
if(back>0.){
if(y>1.13&&x<(y-1.12)*.42){return 3.;}
if(y>1.255+x*.12){return 16.;}
if(y<1.16&&x<.03+(1.16-y)*.42){return 10.;}
if(y<1.07){return 8.;}
return 9.;}
if(y>1.19){if(z<-.012&&x>.1){return 9.;}return 1.;}
if(x<.066){return 7.;}
return 8.;}
if(y>.785){
if(z+nz*.03<-.03&&y>.795+max(0.,x-.10)*.55+max(0.,.05-x)*.35){return 11.;}
if(y>.79+x*1.0){if(y>.955&&x<.05){return 7.;}if(x<.035&&y<.9){return 0.;}return 17.;}}
if(y>.487+max(0.,abs(x-.085)-.03)*.8){
if(x<.062-(.8-y)*.09&&z<.035&&z>-.075){return 14.;}
if(z+nz*.02<-.028){return 13.;}
return 12.;}
if(y>.17&&y<.465){
if(z+nz*.02<-.03){return 15.;}
return 18.;}
return 0.;}
`;

export function classifyMuscleRegion(
  px: number,
  y: number,
  z: number,
  nz: number
): number {
  const x = Math.abs(px);
  const b = 0.131 + Math.max(0, 1.2 - y) * 0.3;

  if (y > 1.44) {
    if (z < -0.035 && y < 1.53 && x < 0.07 - (y - 1.44) * 0.35) return 3;
    return 0;
  }

  if (x > b && y > 0.93 && y < 1.415) {
    if (y > 1.235 + Math.max(0, x - 0.17) * -0.4 && y > 1.225) return 2;
    if (y > 1.115) {
      return z + 0.06 + nz * 0.02 > 0 ? 4 : 5;
    }
    if (y > 0.945) return 6;
    return 0;
  }

  if (x > 0.2 && y < 0.98) return 0;

  if (y > 1.385 - x * 0.12) {
    if (z > -0.025 && x < 0.06) return 0;
    return 3;
  }

  const back = -0.035 - z - nz * 0.03;
  if (y > 0.985) {
    if (back > 0) {
      if (y > 1.13 && x < (y - 1.12) * 0.42) return 3;
      if (y > 1.255 + x * 0.12) return 16;
      if (y < 1.16 && x < 0.03 + (1.16 - y) * 0.42) return 10;
      if (y < 1.07) return 8;
      return 9;
    }
    if (y > 1.19) {
      if (z < -0.012 && x > 0.1) return 9;
      return 1;
    }
    if (x < 0.066) return 7;
    return 8;
  }

  if (y > 0.785) {
    if (
      z + nz * 0.03 < -0.03 &&
      y > 0.795 + Math.max(0, x - 0.1) * 0.55 + Math.max(0, 0.05 - x) * 0.35
    ) {
      return 11;
    }
    if (y > 0.79 + x * 1.0) {
      if (y > 0.955 && x < 0.05) return 7;
      if (x < 0.035 && y < 0.9) return 0;
      return 17;
    }
  }

  if (y > 0.487 + Math.max(0, Math.abs(x - 0.085) - 0.03) * 0.8) {
    if (x < 0.062 - (0.8 - y) * 0.09 && z < 0.035 && z > -0.075) return 14;
    if (z + nz * 0.02 < -0.028) return 13;
    return 12;
  }

  if (y > 0.17 && y < 0.465) {
    if (z + nz * 0.02 < -0.03) return 15;
    return 18;
  }

  return 0;
}
