export function parseIssueForm(body, labels) {
  const fields = {};

  for (let index = 0; index < labels.length; index += 1) {
    const label = labels[index];
    const marker = `### ${label}\n`;
    const markerStart = body.indexOf(marker);
    if (markerStart === -1) {
      fields[label] = "";
      continue;
    }

    const contentStart = markerStart + marker.length;
    const nextStarts = labels
      .slice(index + 1)
      .map((nextLabel) => body.indexOf(`\n### ${nextLabel}\n`, contentStart))
      .filter((position) => position >= 0);
    const contentEnd = nextStarts.length ? Math.min(...nextStarts) : body.length;
    fields[label] = body.slice(contentStart, contentEnd).trim();
  }

  return fields;
}

export function normalizeIssueFormValue(value) {
  return value === "_No response_" ? "" : value;
}
