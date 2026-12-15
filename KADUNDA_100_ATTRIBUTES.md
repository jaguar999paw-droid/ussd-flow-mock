# KADUNDA — 100 attributes and features of the old-school button phone

This is the reference list used to scope the KADUNDA mode. It is a product
vocabulary, not a specification: the browser prototype can reproduce the
interaction language and personality of these phones, but it cannot reproduce
their radio hardware, removable batteries or physical keypads.

The list is grouped as it was written: hardware, software, usability, and
cultural/social attributes.

---

## Hardware features

1. Physical buttons for navigation (for example a numeric keypad).
2. Small monochrome or low-resolution colour screen.
3. Durable plastic or rubberised casing.
4. Compact and lightweight design.
5. Removable battery.
6. External antenna on some models.
7. No touchscreen capability.
8. Basic LED notification lights.
9. Physical power button.
10. Dedicated call and end buttons.
11. Tactile feedback for button presses.
12. Limited storage capacity (megabytes, not gigabytes).
13. No built-in camera on earlier models.
14. Basic camera (VGA or low megapixels) on later models.
15. No built-in flashlight on most models.
16. No fingerprint or biometric sensors.
17. No proximity or ambient light sensors.
18. No gyroscope or accelerometer.
19. No NFC or wireless charging.
20. Basic vibration motor for notifications.
21. MicroSD card slot for external storage on some models.
22. Basic 3.5 mm headphone jack.
23. Mini-USB or proprietary charging ports (no USB-C).
24. FM radio receiver.
25. External speaker for music playback.
26. Physical volume buttons.
27. No waterproof or dustproof rating.
28. Basic hinge mechanism on flip phones.
29. Slide-out QWERTY keyboard on some models.
30. No OLED or AMOLED display technology.
31. No Gorilla Glass or scratch-resistant screens.
32. Basic infrared port on some models.
33. No haptic feedback for touchscreens.
34. No front-facing camera for selfies.
35. No dual-SIM support on most models.
36. No facial recognition or unlock features.

## Software features

37. Basic operating system (for example Nokia Series 40 or Sony Ericsson OS).
38. Pre-installed apps such as calculator, calendar and alarm.
39. Limited app ecosystem (no app store).
40. No multitasking capabilities.
41. Basic web browsing (WAP).
42. No GPS or navigation apps.
43. SMS and MMS messaging.
44. Simple contact management.
45. No social media apps until later models.
46. No email client until later models.
47. Basic Java-based games (for example Snake).
48. No video streaming or YouTube.
49. No voice assistants such as Siri or Google Assistant.
50. No cloud storage or backups.
51. Basic file manager limited to media files.
52. No Wi-Fi connectivity until later models.
53. No Bluetooth file sharing until later models.
54. No QR code scanning capability.
55. No app notifications or push alerts.
56. No screen recording or screenshot functionality.
57. No password managers or secure vaults.
58. No integration with smart home devices.
59. Basic text-to-speech support on some models.
60. No voice-to-text functionality.

## Usability features

61. Long battery life (days of usage).
62. Easy one-handed operation.
63. Tactile feedback for typing.
64. Physical buttons for quick actions.
65. Minimal learning curve for new users.
66. No need for screen protectors or cases.
67. Quick access to call history and contacts.
68. Basic voice commands such as voice dialling.
69. Physical lock/unlock button.
70. No distractions from apps or notifications.
71. Basic alarm clock functionality.
72. Stopwatch and timer apps.
73. Limited customisation options.
74. No need for frequent updates.
75. Simple and intuitive menus.
76. No need for app permissions.
77. Quick access to emergency numbers.
78. Physical button shortcuts such as long press.
79. No accidental touches or swipes.
80. No screen burn-in issues.

## Cultural and social features

81. Iconic designs such as the Nokia 3310.
82. Symbol of reliability and durability.
83. Affordable price point.
84. Widely accessible in rural and low-income areas.
85. No dependency on internet connectivity.
86. Communal usage in some regions.
87. Popular for SMS-based services such as mobile banking.
88. Known for long-lasting batteries.
89. Symbolic of simpler times in mobile communication.
90. No social media addiction or distractions.
91. Embraced by older generations.
92. Nostalgia factor for millennials.
93. Used in areas with limited electricity access.
94. Preferred for emergency communication.
95. Cultural significance in music and movies.
96. Customisation with removable covers.
97. Known for durability in harsh environments.
98. Used for basic productivity tasks.
99. Symbol of environmental sustainability due to long lifespan.
100. Iconic ringtones and alerts such as the Nokia tune.

---

## What the KADUNDA browser mode can reproduce

The prototype deliberately targets the interaction layer, not the hardware:

- **Reproduced:** monochrome screen language, numbered menus, soft-key actions,
  cardinal navigation, keypad tones, persistent status bar, wallpapers,
  screensaver, Snake, calculator, calendar, alarm, stopwatch, torch, SMS inbox,
  contacts, profiles, ringtones, fake call, Easter eggs and local persistence.
- **Simulated rather than reproduced:** signal bars, battery, operator name,
  incoming messages and calls, FM radio, and the "removable battery" joke.
- **Out of scope:** radio hardware, SIM toolkit, physical key travel, removable
  battery, infrared, and any real telephony or payment function.

The point is not to fake a 3310. The point is to see how much of that
interaction philosophy can be rebuilt in JavaScript without pretending to be
an operating system.
