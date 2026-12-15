import { CountyDetail, CountySummary, MitigationProject } from '../types';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 36;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const NAVY = '0.043 0.145 0.271';
const SLATE = '0.200 0.306 0.408';
const INK = '0.063 0.165 0.263';

export function formatCompactCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function pdfText(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function clip(value: string, width: number, size: number): string {
  const max = Math.max(1, Math.floor(width / (size * 0.48)));
  const clean = value.replace(/[^\x20-\x7E]/g, '?');
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(1, max - 3))}...`;
}

class PdfReport {
  private pages: string[][] = [[]];
  private y = PAGE_HEIGHT - MARGIN;

  text(value: string, size: number, bold = false, color = INK) {
    this.ensure(size + 6);
    const font = bold ? 'F2' : 'F1';
    this.page().push(
      `${color} rg BT /${font} ${size} Tf 1 0 0 1 ${MARGIN} ${(this.y - size).toFixed(2)} Tm (${pdfText(value)}) Tj ET`
    );
    this.y -= size + 4;
  }

  paragraph(value: string, size = 9, color = INK) {
    const max = Math.max(8, Math.floor(CONTENT_WIDTH / (size * 0.48)));
    const words = value.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > max && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
    for (const line of lines) this.text(line, size, false, color);
  }

  gap(amount: number) {
    this.y -= amount;
  }

  table(headers: string[], rows: string[][], weights: number[]) {
    const widths = weights.map((weight) => (CONTENT_WIDTH * weight) / weights.reduce((sum, item) => sum + item, 0));
    this.row(headers, widths, true);
    rows.forEach((row, index) => this.row(row, widths, false, index % 2 === 1));
    this.gap(8);
  }

  bytes(footerLabel: string): Uint8Array {
    const streams = this.pages.map((commands, index) => {
      const footer = `${footerLabel} Page ${index + 1} of ${this.pages.length}`;
      return [
        ...commands,
        `${SLATE} rg BT /F1 8 Tf 1 0 0 1 ${MARGIN} 24 Tm (${pdfText(footer)}) Tj ET`
      ].join('\n');
    });
    return encodePdf(streams);
  }

  private row(cells: string[], widths: number[], header: boolean, shaded = false) {
    const height = 16;
    this.ensure(height + 4);
    const top = this.y;
    if (header) {
      this.page().push(`${NAVY} rg ${MARGIN} ${(top - height).toFixed(2)} ${CONTENT_WIDTH} ${height} re f`);
    } else if (shaded) {
      this.page().push(`0.957 0.969 0.980 rg ${MARGIN} ${(top - height).toFixed(2)} ${CONTENT_WIDTH} ${height} re f`);
    }
    let x = MARGIN + 4;
    cells.forEach((cell, index) => {
      const color = header ? '1 1 1' : INK;
      const font = header ? 'F2' : 'F1';
      const shown = clip(cell, widths[index] - 8, 8);
      this.page().push(
        `${color} rg BT /${font} 8 Tf 1 0 0 1 ${x.toFixed(2)} ${(top - 11).toFixed(2)} Tm (${pdfText(shown)}) Tj ET`
      );
      x += widths[index];
    });
    this.y -= height;
  }

  private ensure(needed: number) {
    if (this.y - needed >= 42) return;
    this.pages.push([]);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private page(): string[] {
    return this.pages[this.pages.length - 1];
  }
}

function encodePdf(streams: string[]): Uint8Array {
  const pageIds = streams.map((_, index) => 5 + index * 2);
  const contentIds = streams.map((_, index) => 6 + index * 2);
  const size = 5 + streams.length * 2;
  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets = new Array<number>(size).fill(0);

  const add = (id: number, body: string) => {
    offsets[id] = chunks.join('').length;
    chunks.push(`${id} 0 obj\n${body}\nendobj\n`);
  };

  add(1, '<< /Type /Catalog /Pages 2 0 R >>');
  add(2, `<< /Type /Pages /Count ${streams.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);
  add(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  add(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  streams.forEach((stream, index) => {
    add(
      pageIds[index],
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[index]} 0 R >>`
    );
    add(contentIds[index], `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  const body = chunks.join('');
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let id = 1; id < size; id += 1) {
    xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `${xref}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF\n`;
  return new TextEncoder().encode(body + trailer);
}

export function buildStatewidePdf(
  counties: CountySummary[],
  projects: MitigationProject[],
  requestedBy: string,
  generatedAtUtc: string
): Uint8Array {
  const report = new PdfReport();
  const totalPopulation = counties.reduce((sum, county) => sum + county.population, 0);
  const totalLoss = counties.reduce((sum, county) => sum + county.expectedAnnualLossUsd, 0);
  const average = counties.length === 0 ? 0 : counties.reduce((sum, county) => sum + county.riskScore, 0) / counties.length;
  const veryHigh = counties.filter((county) => county.riskRating === 'Very High').length;
  const funding = projects.reduce((sum, project) => sum + project.estimatedCostUsd, 0);

  report.text('NORTH CAROLINA HAZARD RISK EXPLORER', 14, true, NAVY);
  report.text('Statewide 100-County FEMA Risk Index and Mitigation Summary', 10, false, SLATE);
  report.text(`Generated: ${generatedAtUtc}    Prepared for: ${requestedBy}`, 8, false, SLATE);
  report.paragraph('Capability demo.');
  report.gap(6);
  report.text(
    `Counties ${counties.length} / 100    Very high risk ${veryHigh}    Avg score ${average.toFixed(1)}    Population ${totalPopulation.toLocaleString('en-US')}`,
    9,
    true
  );
  report.text(
    `Expected annual loss ${formatCompactCurrency(totalLoss)}    Mitigation portfolio ${projects.length} projects, ${formatCompactCurrency(funding)}`,
    9
  );
  report.gap(8);

  report.text('Regional Risk Overview', 12, true, NAVY);
  const regions = [...new Set(counties.map((county) => county.region))]
    .map((region) => {
      const group = counties.filter((county) => county.region === region);
      const avg = group.reduce((sum, county) => sum + county.riskScore, 0) / group.length;
      return {
        region,
        count: group.length,
        avg,
        population: group.reduce((sum, county) => sum + county.population, 0),
        loss: group.reduce((sum, county) => sum + county.expectedAnnualLossUsd, 0)
      };
    })
    .sort((a, b) => b.avg - a.avg);
  report.table(
    ['NC Region', 'Counties', 'Avg Risk Score', 'Total Population', 'Expected Annual Loss'],
    regions.map((region) => [
      region.region,
      String(region.count),
      region.avg.toFixed(1),
      region.population.toLocaleString('en-US'),
      formatCompactCurrency(region.loss)
    ]),
    [2, 1, 1.2, 1.5, 1.5]
  );

  report.text('Top 20 Highest-Risk North Carolina Counties', 12, true, NAVY);
  const top = [...counties].sort((a, b) => b.riskScore - a.riskScore || a.name.localeCompare(b.name)).slice(0, 20);
  report.table(
    ['#', 'County', 'Region', 'Score', 'Rating', 'Primary Hazard', 'Est. Annual Loss'],
    top.map((county, index) => [
      String(index + 1),
      `${county.name} (${county.fips})`,
      county.region,
      county.riskScore.toFixed(1),
      county.riskRating,
      county.primaryHazard,
      formatCompactCurrency(county.expectedAnnualLossUsd)
    ]),
    [0.4, 1.8, 1.2, 0.7, 1.2, 1.4, 1.3]
  );

  report.text('Tracked Hazard Mitigation Projects', 12, true, NAVY);
  const orderedProjects = [...projects].sort((a, b) => a.projectCode.localeCompare(b.projectCode));
  report.table(
    ['Code', 'Project Title', 'Program', 'Status', 'Est. Cost', 'BCR'],
    orderedProjects.map((project) => [
      project.projectCode,
      project.title,
      project.fundingProgram,
      project.status,
      formatCompactCurrency(project.estimatedCostUsd),
      project.benefitCostRatio.toFixed(2)
    ]),
    [1.1, 2.4, 1.2, 1, 1, 0.6]
  );

  return report.bytes('Hazard Risk Explorer (Full Stack Demo). FEMA NRI and OpenFEMA data.');
}

export function buildCountyPdf(county: CountyDetail, requestedBy: string, generatedAtUtc: string): Uint8Array {
  const report = new PdfReport();
  report.text(`${county.name.toUpperCase()} COUNTY, NORTH CAROLINA`, 14, true, NAVY);
  report.text(`FIPS ${county.fips}  ${county.region} Region  Hazard and Disaster Profile`, 10, false, SLATE);
  report.text(`Generated: ${generatedAtUtc}    Prepared for: ${requestedBy}`, 8, false, SLATE);
  report.paragraph('Capability demo.');
  report.gap(6);
  report.text(`FEMA risk score ${county.riskScore.toFixed(1)} / 100 (${county.riskRating})`, 10, true);
  report.text(
    `Expected annual loss ${formatCompactCurrency(county.expectedAnnualLossUsd)}    Primary hazard ${county.primaryHazard}`,
    9
  );
  report.text(
    `Social vulnerability ${county.socialVulnerability.toFixed(1)}    Resilience ${county.communityResilience.toFixed(1)}    Population ${county.population.toLocaleString('en-US')}    Area ${county.areaSqMiles.toLocaleString('en-US')} sq mi`,
    9
  );
  report.gap(8);

  report.text('Hazard Breakdown (FEMA National Risk Index Model)', 12, true, NAVY);
  report.table(
    ['Hazard Type', 'Score', 'Rating', 'Expected Annual Loss', 'Ann. Frequency'],
    [...county.hazards]
      .sort((a, b) => b.riskScore - a.riskScore)
      .map((hazard) => [
        hazard.hazardType,
        hazard.riskScore.toFixed(1),
        hazard.riskRating,
        formatCompactCurrency(hazard.expectedAnnualLossUsd),
        `${hazard.annualizedFrequency.toFixed(2)} / yr`
      ]),
    [2, 0.8, 1.2, 1.5, 1.2]
  );

  report.text(`FEMA Disaster Declaration History (${county.disasters.length} Recorded)`, 12, true, NAVY);
  if (county.disasters.length === 0) {
    report.paragraph('No federal disaster declarations recorded in the current OpenFEMA feed.', 9, SLATE);
  } else {
    report.table(
      ['DR #', 'Incident Type', 'Declaration Title', 'Declared Date', 'Est. Obligated'],
      [...county.disasters]
        .sort((a, b) => b.declarationDateUtc.localeCompare(a.declarationDateUtc))
        .slice(0, 20)
        .map((disaster) => [
          `${disaster.declarationType}-${disaster.disasterNumber}`,
          disaster.incidentType,
          disaster.title,
          disaster.declarationDateUtc.slice(0, 10),
          formatCompactCurrency(disaster.femaObligatedUsd)
        ]),
      [0.9, 1.2, 2.2, 1.1, 1.2]
    );
  }

  report.text(`County Mitigation Projects (${county.mitigationProjects.length})`, 12, true, NAVY);
  if (county.mitigationProjects.length === 0) {
    report.paragraph('No active mitigation projects tracked for this county yet.', 9, SLATE);
  } else {
    report.table(
      ['Code', 'Title', 'Program', 'Status', 'Est. Cost'],
      [...county.mitigationProjects]
        .sort((a, b) => a.projectCode.localeCompare(b.projectCode))
        .map((project) => [
          project.projectCode,
          project.title,
          project.fundingProgram,
          `${project.status} (${project.percentComplete}%)`,
          formatCompactCurrency(project.estimatedCostUsd)
        ]),
      [1.1, 2.4, 1.2, 1.3, 1.1]
    );
  }

  return report.bytes(`${county.name} County Risk Profile. Hazard Risk Explorer (Full Stack Demo).`);
}
