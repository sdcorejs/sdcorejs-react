/** A picture of a shelf label, drawn here so the page needs no other server. */
export const picture = (name: string, from: string, to: string, width = 960, height = 640) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6"><path d="M0 ${height * 0.7}h${width}M0 ${height * 0.4}h${width}"/><rect x="${width * 0.12}" y="${height * 0.45}" width="${width * 0.2}" height="${height * 0.25}"/><rect x="${width * 0.4}" y="${height * 0.5}" width="${width * 0.16}" height="${height * 0.2}"/><rect x="${width * 0.64}" y="${height * 0.42}" width="${width * 0.24}" height="${height * 0.28}"/></g><text x="50%" y="24%" fill="#fff" font-family="sans-serif" font-size="${width / 14}" text-anchor="middle">${name}</text></svg>`,
  );
