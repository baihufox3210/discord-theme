(function () {
  "use strict";
  var patcher = vendetta.patcher;
  var metro = vendetta.metro;
  var React = metro.common.React;
  var RN = metro.common.ReactNative;
  var storage = vendetta.plugin.storage;

  var CLEAR = [
    "BACKGROUND_PRIMARY", "BACKGROUND_SECONDARY", "BACKGROUND_SECONDARY_ALT",
    "BACKGROUND_TERTIARY", "BACKGROUND_MOBILE_PRIMARY", "BACKGROUND_MOBILE_SECONDARY",
    "BG_BASE_PRIMARY", "BG_BASE_SECONDARY", "BG_BASE_TERTIARY", "CHAT_BACKGROUND",
    "BACKGROUND_BASE_LOWEST", "BACKGROUND_BASE_LOWER", "BACKGROUND_BASE_LOW",
    "HOME_BACKGROUND"
  ];
  var SEMI = [
    "CARD_PRIMARY_BG", "CARD_SECONDARY_BG", "BG_SURFACE_RAISED",
    "BACKGROUND_SURFACE_HIGH", "BACKGROUND_SURFACE_HIGHER", "BACKGROUND_SURFACE_HIGHEST",
    "REDESIGN_CHAT_INPUT_BACKGROUND", "REDESIGN_ACTIVITY_CARD_BACKGROUND"
  ];
  var SEMI_ALPHA = "8c";

  function wallpaperUrl() {
    if (storage.url) return storage.url;
    try {
      var t = vendetta.themes.getCurrentTheme();
      return t && t.data && t.data.background && t.data.background.url;
    } catch (e) {
      return null;
    }
  }

  function withAlpha(color, alphaHex) {
    if (typeof color !== "string" || color[0] !== "#") return color;
    var hex = color.slice(1);
    if (hex.length === 3) hex = hex.split("").map(function (c) { return c + c; }).join("");
    if (hex.length === 8) hex = hex.slice(0, 6);
    if (hex.length !== 6) return color;
    return "#" + hex + alphaHex;
  }

  var InsideWallpaper = React.createContext(false);

  function Wallpaper(props) {
    var inside = React.useContext(InsideWallpaper);
    var url = wallpaperUrl();
    if (inside || !url) return props.children;
    return React.createElement(
      InsideWallpaper.Provider,
      { value: true },
      React.createElement(
        RN.ImageBackground,
        { source: { uri: url }, style: { flex: 1 }, resizeMode: "cover" },
        props.children
      )
    );
  }

  var unpatches = [];

  return {
    onLoad: function () {
      var tokens = metro.findByProps("SemanticColor");
      var resolver = tokens && tokens.default && (tokens.default.meta || tokens.default.internal);
      if (resolver) {
        var sym;
        unpatches.push(patcher.after("resolveSemanticColor", resolver, function (args, ret) {
          var obj = args[1];
          if (!obj || typeof obj !== "object") return ret;
          sym = sym || Object.getOwnPropertySymbols(obj)[0];
          var name = sym ? obj[sym] : null;
          if (CLEAR.indexOf(name) !== -1) return "#00000000";
          if (SEMI.indexOf(name) !== -1) return withAlpha(ret, SEMI_ALPHA);
          return ret;
        }));
      } else {
        vendetta.logger.error("Global Wallpaper: colour resolver not found");
      }

      var ErrorBoundary = metro.findByName("ErrorBoundary");
      if (ErrorBoundary && ErrorBoundary.prototype) {
        unpatches.push(patcher.after("render", ErrorBoundary.prototype, function (args, ret) {
          if (this && this.state && this.state.error) return ret;
          return React.createElement(Wallpaper, null, ret);
        }));
      } else {
        vendetta.logger.error("Global Wallpaper: ErrorBoundary not found");
      }
    },
    onUnload: function () {
      unpatches.forEach(function (u) { u(); });
      unpatches = [];
    }
  };
})()
