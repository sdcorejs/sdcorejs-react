/** Writes a small PDF in the browser, so the example needs no file from a server. */
const chapters = [
  ['Receiving goods', ['Check the seal of the truck', 'Count the pallets', 'Report damaged goods']],
  ['Storage', ['Choose a free location', 'Scan the pallet and the shelf']],
  ['Picking', ['Print the picking list', 'Pick the oldest batch first', 'Hand over to packing']],
  ['Delivery', ['Plan the route', 'Load in reverse order']],
] as const;
const filler = [
  'Every pallet has one label. The label shows the item, the batch and the date of receipt.',
  'A pallet without a label stays in the inspection area until the shift lead decides.',
  'Record the quantity before the truck leaves. Later corrections need a second signature.',
  'The scanner works without a network. It sends the records when the connection is back.',
  'Goods with a batch number leave the warehouse in the order of their expiry date.',
];
const escape = (text: string) => text.replace(/[\\()]/g, '\\$&');

export function samplePdf(): Uint8Array<ArrayBuffer> {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);
  const line = (size: number, x: number, y: number, text: string, font = 'F1') =>
    `BT /${font} ${size} Tf ${x} ${y} Td (${escape(text)}) Tj ET`;
  // 1 catalog, 2 pages, 3 and 4 fonts, 5 outline. Pages, contents and outline entries follow.
  const pages: { heading: string; section: string; chapter: number; wide: boolean }[] = [];
  chapters.forEach(([heading, sections], chapter) =>
    sections.forEach((section) =>
      pages.push({ heading, section, chapter, wide: section === 'Plan the route' }),
    ),
  );
  const firstPage = 6;
  const pageId = (index: number) => firstPage + index * 2;
  const firstEntry = firstPage + pages.length * 2;
  const entryCount = chapters.length + pages.length + 1;
  add('<< /Type /Catalog /Pages 2 0 R /Outlines 5 0 R >>');
  add(
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => pageId(i) + ' 0 R').join(' ')}] >>`,
  );
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  add(
    `<< /Type /Outlines /First ${firstEntry} 0 R /Last ${firstEntry + entryCount - 1} 0 R /Count ${entryCount} >>`,
  );
  pages.forEach(({ heading, section, chapter, wide }, index) => {
    const [width, height] = wide ? [842, 595] : [595, 842];
    const text = [
      line(10, 56, height - 48, 'Warehouse handbook'),
      line(22, 56, height - 104, `${chapter + 1}. ${heading}`, 'F2'),
      line(14, 56, height - 136, section, 'F2'),
      ...Array.from({ length: wide ? 14 : 26 }, (_, row) =>
        line(11, 56, height - 172 - row * 20, filler[(row + index) % filler.length]!),
      ),
      `0.8 G 56 ${height - 60} m ${width - 56} ${height - 60} l S`,
      line(10, width - 110, 32, `Page ${index + 1} of ${pages.length}`),
    ].join('\n');
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${pageId(index) + 1} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`,
    );
    add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
  });
  let next = firstEntry;
  let page = 0;
  const tops: number[] = [];
  chapters.forEach(([, sections]) => {
    tops.push(next);
    next += 1 + sections.length;
  });
  const link = next;
  chapters.forEach(([heading, sections], chapter) => {
    const own = tops[chapter]!;
    const around = [
      `/Next ${tops[chapter + 1] ?? link} 0 R`,
      chapter ? `/Prev ${tops[chapter - 1]} 0 R` : '',
    ].join(' ');
    add(
      `<< /Title (${chapter + 1}. ${heading}) /Parent 5 0 R ${around} /Dest [${pageId(page)} 0 R /Fit] /First ${own + 1} 0 R /Last ${own + sections.length} 0 R /Count ${sections.length} >>`,
    );
    sections.forEach((section, index) => {
      const beside = [
        index < sections.length - 1 ? `/Next ${own + index + 2} 0 R` : '',
        index ? `/Prev ${own + index} 0 R` : '',
      ].join(' ');
      add(`<< /Title (${section}) /Parent ${own} 0 R ${beside} /Dest [${pageId(page++)} 0 R /Fit] >>`);
    });
  });
  add(
    `<< /Title (SDCoreJS) /Parent 5 0 R /Prev ${tops.at(-1)} 0 R /A << /S /URI /URI (https://github.com/sdcorejs/sdcorejs-react) >> >>`,
  );
  let file = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => {
    const start = file.length;
    file += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return start;
  });
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`;
  return new TextEncoder().encode(file) as Uint8Array<ArrayBuffer>;
}
