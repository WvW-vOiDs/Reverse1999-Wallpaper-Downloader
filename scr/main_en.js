// Global variables to control download state
let isDownloading = false;
let currentImageIndex = 0;
let totalImages = 0;
let stopDownloadFlag = false;

function stopDownload() {
  if (isDownloading) {
    stopDownloadFlag = true;
    console.log("Download will stop after the current image item completes...");
  } else {
    console.log("No download is in progress");
  }
}

function shouldStop() {
  return stopDownloadFlag;
}

function resetDownloadState() {
  isDownloading = false;
  currentImageIndex = 0;
  totalImages = 0;
  stopDownloadFlag = false;
}

async function downloadImageFromUrl(url, filename) {
  if (!url) return Promise.resolve();

  // Replace spaces in URL with %20 to avoid fetch failure
  const safeUrl = url.replace(/ /g, '%20');

  try {
    const response = await fetch(safeUrl, { mode: 'cors' });
    if (!response.ok) throw new Error(`HTTP error ${response.status}`);

    // Try to infer extension from Content-Type (if filename has no extension)
    const contentType = response.headers.get('content-type');
    let finalFilename = filename;
    if (contentType && !/\.[a-zA-Z0-9]+$/.test(filename)) {
      const extMap = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/gif': 'gif',
        'image/webp': 'webp'
      };
      const ext = extMap[contentType.split(';')[0].trim().toLowerCase()] || null;
      if (ext) finalFilename = `${filename}.${ext}`;
    }

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = finalFilename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    }, 150);

    return;
  } catch (err) {
    console.error(`Download failed: ${filename}`, err);
    return;
  }
}

// Extract image URL from onclick attribute
function extractUrlFromOnclick(onclickText) {
  if (!onclickText) return null;
  // Allow spaces inside quotes: match until the first same-type quote
  const quoted = onclickText.match(/['"]\s*(https?:\/\/[^'"]+)\s*['"]/i);
  if (quoted && quoted[1]) return quoted[1].replace(/[,\)\]]+$/,'');
  return null;
}

function getFileExtension(url) {
  if (!url) return 'jpg';

  const match = url.match(/\.([a-zA-Z0-9]+)(?:[?#]|$)/);
  if (match && match[1]) {
    return match[1].toLowerCase();
  }

  if (url.includes('.jpg') || url.includes('.jpeg')) return 'jpg';
  if (url.includes('.png')) return 'png';
  if (url.includes('.gif')) return 'gif';
  if (url.includes('.webp')) return 'webp';

  return 'jpg';
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Batch download with options and stop support (defaults to download all)
async function downloadAllImages({ downloadThumbnail = true, downloadPC = true, downloadMobile = true, concurrency = 5 } = {}) {
  if (isDownloading) {
    console.log("A download is already in progress, please stop it first");
    return;
  }

  resetDownloadState();
  isDownloading = true;

  const imageItems = Array.from(document.querySelectorAll('.flex-row.papermask-mid-box'));
  totalImages = imageItems.length;

  if (totalImages === 0) {
    console.error("No image items found");
    resetDownloadState();
    return;
  }

  console.log(`Found ${totalImages} image items, starting parallel download (concurrency: ${concurrency})...`);
  console.log("To stop the download, call: stopDownload()");

  let nextIndex = 0;

  async function processItem(index) {
    const imageItem = imageItems[index];

    try {
      console.log(`\n=== Processing item ${index + 1}/${totalImages} (worker) ===`);

      // Download thumbnail
      if (downloadThumbnail && !shouldStop()) {
        const thumbnailImg = imageItem.querySelector('.papermask-mid-list img');
        if (thumbnailImg) {
          const thumbnailUrl = thumbnailImg.src || thumbnailImg.getAttribute('data-src');
          if (thumbnailUrl) {
            const fileExtension = getFileExtension(thumbnailUrl);
            const filename = `image_${index + 1}_thumbnail.${fileExtension}`;
            console.log(`Downloading thumbnail: ${filename}`);
            await downloadImageFromUrl(thumbnailUrl, filename);
            await delay(500);
          }
        }
      }

      // Download PC image
      if (downloadPC && !shouldStop()) {
        const pcButton = imageItem.querySelector('img[src*="pc.png"]');
        if (pcButton) {
          const onclickText = pcButton.getAttribute('onclick') || (pcButton.onclick && pcButton.onclick.toString());
          const pcUrl = extractUrlFromOnclick(onclickText);
          if (pcUrl) {
            const fileExtension = getFileExtension(pcUrl);
            const filename = `image_${index + 1}_pc.${fileExtension}`;
            console.log(`Downloading PC image: ${filename}`);
            await downloadImageFromUrl(pcUrl, filename);
            await delay(500);
          }
        }
      }

      // Download mobile image
      if (downloadMobile && !shouldStop()) {
        const mobileButton = imageItem.querySelector('img[src*="mobile.png"]');
        if (mobileButton) {
          const onclickText = mobileButton.getAttribute('onclick') || (mobileButton.onclick && mobileButton.onclick.toString());
          const mobileUrl = extractUrlFromOnclick(onclickText);
          if (mobileUrl) {
            const fileExtension = getFileExtension(mobileUrl);
            const filename = `image_${index + 1}_mobile.${fileExtension}`;
            console.log(`Downloading mobile image: ${filename}`);
            await downloadImageFromUrl(mobileUrl, filename);
            await delay(500);
          }
        }
      }
    } catch (e) {
      console.error(`Error processing item ${index + 1}:`, e);
    } finally {
      // Mark this image item as completed (regardless of success/failure)
      currentImageIndex += 1;
      console.log(`Completed ${currentImageIndex}/${totalImages} image items`);
    }
  }

  // Worker pool: start `concurrency` workers in parallel, each grabs nextIndex and processes
  const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (true) {
      if (shouldStop()) break;

      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= totalImages) break;

      await processItem(idx);
    }
  });

  await Promise.all(workers);

  if (shouldStop()) {
    console.log(`\n Download stopped. Completed ${currentImageIndex}/${totalImages} image items`);
  } else {
    console.log("\n🎉 All image downloads completed!");
  }

  resetDownloadState();
}

// Test single image item
function testFirstImageItem() {
  console.log("Testing download for the first image item...");

  const firstImageItem = document.querySelector('.flex-row.papermask-mid-box');
  if (!firstImageItem) {
    console.error("No image item found");
    return;
  }

  // Get PC button
  const pcButton = firstImageItem.querySelector('img[src*="pc.png"]');
  if (pcButton && pcButton.onclick) {
    const onclickText = pcButton.getAttribute('onclick');
    console.log("PC button onclick content:", onclickText);

    const pcUrl = extractUrlFromOnclick(onclickText);
    console.log("Extracted PC URL:", pcUrl);

    if (pcUrl) {
      const fileExtension = getFileExtension(pcUrl);
      const filename = `test_pc.${fileExtension}`;
      console.log(`Downloading PC image: ${filename}`);
      downloadImageFromUrl(pcUrl, filename);
    }
  }

  // Delay handling mobile image
  setTimeout(() => {
    const mobileButton = firstImageItem.querySelector('img[src*="mobile.png"]');
    if (mobileButton && mobileButton.onclick) {
      const onclickText = mobileButton.getAttribute('onclick');
      console.log("Mobile button onclick content:", onclickText);

      const mobileUrl = extractUrlFromOnclick(onclickText);
      console.log("Extracted mobile URL:", mobileUrl);

      if (mobileUrl) {
        const fileExtension = getFileExtension(mobileUrl);
        const filename = `test_mobile.${fileExtension}`;
        console.log(`Downloading mobile image: ${filename}`);
        downloadImageFromUrl(mobileUrl, filename);
      }
    }
  }, 2000);
}

// Get download status (returns status object, no automatic output)
function getDownloadStatus() {
  return {
    isDownloading: isDownloading,
    completedItems: currentImageIndex,
    totalImageItems: totalImages,
    progress: isDownloading ? `${currentImageIndex}/${totalImages}` : (totalImages === 0 ? "Not started" : `${currentImageIndex}/${totalImages}`)
  };
}

// Usage instructions
console.log(`
=== Image Downloader Usage ===

Function signature:
downloadAllImages(options)

options parameter (object, optional):
- downloadThumbnail (boolean) whether to download thumbnails (default: true)
- downloadPC (boolean) whether to download PC images (default: true)
- downloadMobile (boolean) whether to download mobile images (default: true)
- concurrency (number) number of image items processed in parallel (default: 5)

Examples:
1. Default (download all types):
   downloadAllImages();

2. Named-parameter style (only download PC and Mobile):
   downloadAllImages({ downloadThumbnail: false, downloadPC: true, downloadMobile: true });

3. Specify concurrency:
   downloadAllImages({ downloadThumbnail: false, downloadPC: true, downloadMobile: true, concurrency: 10 });

4. Stop downloading:
   stopDownload();

Other functions:
- testFirstImageItem(): test download for the first image item
`);