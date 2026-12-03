function upgradeToHttps(url) {
  return url.startsWith('http://') ? `https://${url.slice('http://'.length)}` : url;
}

export function normalizeCandidateUrls(candidate) {
  return {
    ...candidate,
    url: candidate.url ? upgradeToHttps(candidate.url) : null,
    howtoUrl: candidate.howtoUrl ? upgradeToHttps(candidate.howtoUrl) : null,
    downloadUrl: candidate.downloadUrl ? upgradeToHttps(candidate.downloadUrl) : null,
  };
}