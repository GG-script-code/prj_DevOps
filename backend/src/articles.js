const IMAGE_FORMATS = ['superJumbo', 'jumbo', 'xlarge', 'large'];

function toImageUrl(url) {
  if (!url) return null;
  return url.startsWith('http') ? url : `https://www.nytimes.com/${url.replace(/^\/+/, '')}`;
}

/** Il NYT descrive le immagini con un elenco (Top Stories) o con un oggetto (Article Search). */
function pickImage(multimedia) {
  if (Array.isArray(multimedia)) {
    const preferred = IMAGE_FORMATS.map((format) =>
      multimedia.find((item) => item.format === format),
    ).find(Boolean);
    return toImageUrl((preferred || multimedia[0])?.url);
  }
  return toImageUrl(multimedia?.default?.url || multimedia?.thumbnail?.url);
}

function isPublishable(article) {
  return Boolean(article.title) && /^https?:\/\//.test(article.url);
}

/** Top Stories → formato unico usato dal front end. */
export function fromTopStories(results) {
  return results
    .map((item) => ({
      title: item.title || '',
      url: item.url || '',
      abstract: item.abstract || '',
      byline: item.byline || '',
      section: item.section || '',
      imageUrl: pickImage(item.multimedia),
    }))
    .filter(isPublishable);
}

/** Article Search → stesso formato, partendo da campi con nomi diversi. */
export function fromArticleSearch(docs) {
  return docs
    .map((doc) => ({
      title: doc.headline?.main || '',
      url: doc.web_url || '',
      abstract: doc.abstract || doc.snippet || '',
      byline: doc.byline?.original || '',
      section: doc.section_name || '',
      imageUrl: pickImage(doc.multimedia),
    }))
    .filter(isPublishable);
}
