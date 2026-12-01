const capacitor=globalThis.Capacitor;

// The native journal survives WebView suspension. The public website uses browser GPS.
export const nativeLocation=capacitor?.isNativePlatform?.()&&capacitor.isPluginAvailable?.('WoofLocation')?
  capacitor.Plugins.WoofLocation:null;

export const woofSiteUrl='https://woof-demo-canine.digiotony01.chatgpt.site/';
export function publicWoofBase() {
  return nativeLocation?woofSiteUrl:location.href;
}
