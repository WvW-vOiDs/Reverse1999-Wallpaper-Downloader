import requests
import math
import time
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from requests.utils import requote_uri
import os

def extract_all_image_urls(api_url, headers, page_size, output_file="image_urls.txt"):
    """
    Extract all image URLs and save to a file
    """

    session = requests.Session()
    session.headers.update(headers)

    # Add retry strategy to avoid transient failures
    retries = Retry(total=3, backoff_factor=0.5, status_forcelist=[429,500,502,503,504])
    session.mount("https://", HTTPAdapter(max_retries=retries))
    session.mount("http://", HTTPAdapter(max_retries=retries))

    # First fetch the first page to learn the total count
    print("Getting total number of images...")
    first_page_data = request_page(session, api_url, 1, 1)
    if not first_page_data:
        print("Unable to get API data. Please check network and API availability")
        return []

    total_items = first_page_data.get("total")
    if total_items is None:
        print("API response missing 'total' field, cannot continue")
        return []

    try:
        total_items = int(total_items)
    except Exception:
        print(f"Unable to parse total field: {total_items}")
        return []

    if total_items == 0:
        print("No images found, exiting")
        return []

    total_pages = math.ceil(total_items / page_size)

    print(f"Found {total_items} images, need to extract {total_pages} pages")

    all_urls = []
    all_images_info = []

    # Extract page by page
    for page in range(1, total_pages + 1):
        print(f"Extracting page {page}/{total_pages}...")

        page_data = request_page(session, api_url, page, page_size)
        if not page_data or "pageData" not in page_data:
            print(f"Failed to get data for page {page}")
            continue

        images = page_data["pageData"]
        print(f"Page {page} contains {len(images)} images")

        # Extract all image info from current page
        for item in images:
            if not item.get("pictureUrl"):
                continue

            img_url = item["pictureUrl"]
            all_urls.append(img_url)
            all_images_info.append({
                "url": img_url,
                "id": item.get("id"),
                "title": item.get("title"),
                "desc": item.get("desc"),
                "updateTime": item.get("updateTime")
            })

        # Inter-page delay
        if page < total_pages:
            time.sleep(0.5)

    # Save URL list for wget (URL encoding)
    output_path = os.path.abspath(output_file)
    parent_dir = os.path.dirname(output_path)
    if parent_dir:
        os.makedirs(parent_dir, exist_ok=True)

    with open(output_path, "w", encoding="utf-8") as f:
        for url in all_urls:
            # Use requote_uri for more comprehensive URL encoding
            encoded_url = requote_uri(url)
            f.write(encoded_url + "\n")

    print(f"\nExtraction completed!")
    print(f"Total extracted image URLs: {len(all_urls)}")
    print(f"URL list saved to: {output_file}")

    return all_urls

def request_page(session, api_url, current_page, page_size):
    """Request single page data"""
    try:
        data = {
            "current": current_page,
            "pageSize": page_size
        }

        response = session.post(api_url, json=data, timeout=15)
        response.raise_for_status()

        try:
            result = response.json()
        except ValueError:
            print(f"Page {current_page} did not return JSON")
            return None

        if result.get("code") == 200:
            return result.get("data", {})
        else:
            print(f"API returned error: {result.get('msg', 'Unknown error')}")
            return None

    except Exception as e:
        print(f"Error requesting page {current_page}: {str(e)}")
        return None

if __name__ == "__main__":
    import time

    print("Start extracting image URLs...")

    extract_all_image_urls(
        api_url = "https://re.bluepoch.com/activity/official/websites/picture/query",
        headers = {
            'accept': 'application/json, text/javascript, */*; q=0.01',
            'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6,zh-TW;q=0.5',
            'content-type': 'application/json; charset=UTF-8',
            'origin': 'https://re.bluepoch.com',
            'priority': 'u=1, i',
            'referer': 'https://re.bluepoch.com/home/detail.html',
            'sec-ch-ua': '"Chromium";v="142", "Microsoft Edge";v="142", "Not=A?Brand";v="99"',
            'sec-ch-ua-mobile': '?0',
            'sec-ch-ua-platform': '"Windows"',
            'sec-fetch-dest': 'empty',
            'sec-fetch-mode': 'cors',
            'sec-fetch-site': 'same-origin',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0',
            'x-requested-with': 'XMLHttpRequest'
        },
        page_size = 15,
        output_file = "output/image_urls.txt"
    )