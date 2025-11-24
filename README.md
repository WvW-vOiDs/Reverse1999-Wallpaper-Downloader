## Introduction

A script to download official wallpaper from the Chinese and English websites of [Reverse 1999](https://re.bluepoch.com/).

## Usage

### International Version

1. Visit the international site [Gallery page](https://re1999.bluepoch.com/en/home/detail.html#wallpaper).
2. Scroll the page all the way to the bottom.
3. Open the console (Edge/Chrome default shortcut: <kbd>F12</kbd>), copy the entire contents of `scr/main_en.js` into the console, and run it.
4. In the console, enter `testFirstImageItem()`. If the test download starts successfully, delete the downloaded test images and proceed to the next step.
5. In the console, enter `downloadAllImages({ downloadThumbnail: false, downloadPC: true, downloadMobile: true, concurrency: 10 })` to start downloading all images.