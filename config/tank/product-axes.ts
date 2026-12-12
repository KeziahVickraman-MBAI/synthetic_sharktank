// Stage 3 (Ideas): the two product axes the SERVER fixes for every idea, as it fixes the analogy
// domain. Left to itself a model reaches for the same few answers a plain chat gives (a clip that
// records, a speaker or hub, a fridge or wall display, a phone app). Handing each idea a different
// familiar form and a different main sensing method pushes the batch apart before the model starts.
// The forms that a plain chat suggests most often (clip-on recorder, pendant, smart speaker, hub,
// fridge magnet, wall tablet) are left out on purpose.
// Pure data: safe on the server, in the browser and in tests.

export interface ProductForm {
  id: string;
  /** The familiar consumer form, as handed to the model ("kind"). */
  name: string;
}

export interface ProductSignal {
  id: string;
  /** The main sensing or AI capability the idea works from, as handed to the model ("works_by"). */
  name: string;
}

const f = (id: string, name: string): ProductForm => ({ id, name });
const g = (id: string, name: string): ProductSignal => ({ id, name });

export const PRODUCT_FORMS: ProductForm[] = [
  f("light-switch", "a light-switch plate"),
  f("doormat", "a doormat or floor mat"),
  f("wristband", "a soft wristband"),
  f("keyring", "a keyring fob"),
  f("bag-tag", "a bag or school-bag tag"),
  f("mug-lid", "a mug, bottle or lid"),
  f("coaster-tray", "a coaster or key tray"),
  f("bedside-lamp", "a bedside lamp"),
  f("picture-frame", "a picture frame"),
  f("door-handle", "a door handle or handle sleeve"),
  f("car-vent", "a car air-vent clip"),
  f("soft-toy", "a soft toy"),
  f("pen", "a pen or marker"),
  f("desk-dial", "a desk dial or knob"),
  f("shelf-strip", "a shelf-edge strip"),
  f("shoe-rack", "a shoe rack or shoe-cabinet insert"),
  f("charging-stand", "a phone charging stand"),
  f("hanger", "a coat hook or hanger"),
  f("calendar-board", "a paper calendar or whiteboard holder"),
  f("night-light", "a plug-in night light"),
  f("lunchbox", "a lunchbox or food container"),
  f("umbrella-stand", "an umbrella or shoe-horn stand by the door"),
];

export const PRODUCT_SIGNALS: ProductSignal[] = [
  g("radar", "radar presence and movement sensing"),
  g("weight", "a weight or load sensor"),
  g("camera-scene", "a camera reading a scene or objects"),
  g("camera-text", "a camera reading handwriting or printed paper"),
  g("touch-grip", "touch, squeeze or grip pressure"),
  g("voice-speaker", "a microphone with speaker recognition"),
  g("nfc-tap", "NFC taps from phones, cards or tags"),
  g("motion", "a motion and orientation sensor (accelerometer)"),
  g("door-contact", "door or lid open-and-close contact"),
  g("uwb", "ultra-wideband location of family phones"),
  g("pen-stroke", "pen-stroke capture"),
  g("routine", "a routine learned from when things usually happen"),
  g("light-colour", "ambient light and colour sensing"),
  g("vibration", "vibration through a surface (knocks, footsteps)"),
  g("phone-message", "messages and photos forwarded from family phones"),
];
