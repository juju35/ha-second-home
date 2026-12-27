// Entry point: the modules in their order. scripts/build-frontend.mjs (scripts/bundle.mjs) concatenates them in this
// order into the single module the integration serves.
import "./core.js";
import "./icons.js";
import "./art-house.js";
import "./scenery.js";
import "./house-kit.js";
import "./rooms-site.js";
import "./rooms-indoors.js";
import "./rooms-outdoors.js";
import "./rooms.js";
import "./house-styles.js";
import "./house.js";
import "./scene.js";
import "./model.js";
import "./room-drag.js";
import "./fold.js";
import "./widgets.js";
import "./illustrations.js";
import "./tabs.js";
import "./styles.js";
import "./camera-zoom.js";
import "./camera-frigate.js";
import "./play-watch.js";
import "./recordings-source.js";
import "./recordings.js";
import "./recordings-all.js";
import "./panel.js";
// The assembled module's own exports (the other `export`s only join the modules)
export { SECOND_HOME_VERSION, HM_EN, hmDegrees, hmEsc, hmMinutes, hmNum, hmWhen } from "./core.js";
export { hmHouseSvg, hmRoomSvg } from "./house.js";
export { HM_ILLUSTRATIONS, hmPickHtml } from "./illustrations.js";
export { hmDeal, hmDragRow } from "./room-drag.js";
export { hmAutos, hmCameras, hmChoices, hmFit, hmMove, hmPlace, hmWhere, hmLows, hmMonth, hmPast, hmUsed } from "./model.js";
export { hmRecAt, hmRecClips, hmRecConf, hmRecCopied, hmRecDayOf, hmRecDays, hmRecPath, hmRecReady, hmRecSources, hmRecTapo, hmRecTimes } from "./recordings-source.js";
export { hmRecEnd, hmRecNext, hmRecOn } from "./recordings-all.js";
export { hmFrigate, hmSeen } from "./camera-frigate.js";
export { HM_LOOKS } from "./tabs.js";
export { SecondHome } from "./panel.js";
