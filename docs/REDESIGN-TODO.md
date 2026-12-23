# Redesign to-do

Branch: `salwa_dev`. Designs: Desktop screenshots from 2026-11-28
(1.02.40 Homepage, 1.02.46 Sidebar Drawer, 1.02.50 Chat, 1.02.55 Hikmah,
1.02.59 Reference_Lookup_Home).

## Done (2026-11-28)

- [x] Homepage rebuilt from the design (greeting, Ask About Islam box,
      Continue Learning, Quiz of the Day)
- [x] Sidebar drawer (chat search, Support Deen, Saved Books, Hikmah Tree
      progress, Past Chats)
- [x] Floating glass tab bar with real icons
- [x] Spring press animation on Home, sidebar and tab bar (`PressableScale`)
- [x] One shared learning-progress source for Home and sidebar
      (`useLearningProgress`)
- [x] Font pairing on Home: Lora Italic + Montserrat for smaller text

## Next up

- [ ] Test by hand on the simulator (taps weren't automated):
  - [ ] Ask Deen carries the question into Chat
  - [ ] Quiz answers show correct and wrong states, and Try again resets
  - [ ] Drawer closes from its control and from a backdrop tap
  - [ ] Chat search filters the list
  - [ ] Tapping a past chat opens it in Chat
  - [ ] Support Deen opens the donate page, and the Hikmah card opens the lesson
  - [ ] VoiceOver: focus moves into the drawer, then back to the menu button
- [ ] Redesign Chat screen (design 1.02.50)
- [ ] Redesign Hikmah screen (design 1.02.55)
- [ ] Redesign Library / Reference Lookup screen (design 1.02.59)
- [ ] Roll the press animation out app-wide: swap about 100 `TouchableOpacity`
      uses in 38 files for `PressableScale`. Note `app/vision.tsx` wraps
      `TouchableOpacity` in `Animated.createAnimatedComponent`.
- [ ] Decide: should "Ask Deen" send the question right away? Today it only
      fills in the chat box.
- [ ] Decide: should the sidebar close control be an X? Today it's the menu
      icon, as in the design.
- [ ] Merge `develop` (Haidar's 7-language i18n) into `salwa_dev`, then move
      Home and sidebar text into translation keys.
- [ ] Onboarding first screen: dark status-bar icons on a dark background.
- [ ] Check layouts on a small phone (iPhone 17e / SE) and on Android.
- [ ] Decide whether Home needs a dark-mode version (it's white-only now).

## Needs a feature or backend first

- [ ] Saved Books: no feature exists, so the card shows "Soon". Build it,
      then show the real count.
- [ ] Voice input for the microphone button (shows "coming soon" today).
- [ ] Quiz of the Day: the question is fixed in `app/(tabs)/index.tsx`.
      Needs a daily source.
- [ ] Escape key on an iPhone/iPad hardware keyboard to close the drawer
      (React Native doesn't pass it through on iOS).

## When ready

- [ ] Open a pull request from `salwa_dev`.
