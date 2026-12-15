import { CountyPlanDetail, DisasterDeclaration } from '../types';
import { zipStore } from './staticZip';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function money(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function day(iso: string | null, empty: string): string {
  return iso ? iso.slice(0, 10) : empty;
}

function paragraph(text: string, styleId: string): string {
  return `<w:p><w:pPr><w:pStyle w:val="${escapeXml(styleId)}"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function table(headers: string[], rows: string[][]): string {
  const headerCells = headers
    .map(
      (header) =>
        `<w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="0B2545"/></w:tcPr><w:p><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t xml:space="preserve">${escapeXml(header)}</w:t></w:r></w:p></w:tc>`
    )
    .join('');
  const body = rows
    .map((row) => {
      const cells = row
        .map((cell) => `<w:tc><w:p><w:r><w:t xml:space="preserve">${escapeXml(cell)}</w:t></w:r></w:p></w:tc>`)
        .join('');
      return `<w:tr>${cells}</w:tr>`;
    })
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/><w:left w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/><w:right w:val="single" w:sz="4" w:space="0" w:color="BCCCDC"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D9E2EC"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D9E2EC"/></w:tblBorders></w:tblPr><w:tr>${headerCells}</w:tr>${body}</w:tbl>`;
}

export function buildCountyPlanDocx(
  plan: CountyPlanDetail,
  disasters: DisasterDeclaration[],
  requestedBy: string,
  generatedAtUtc: string
): Uint8Array {
  const hazards = [...plan.hazardSections].sort((a, b) => b.riskScore - a.riskScore);
  const projects = [...plan.linkedMitigationActions].sort((a, b) => a.projectCode.localeCompare(b.projectCode));
  const recentDisasters = [...disasters]
    .sort((a, b) => b.declarationDateUtc.localeCompare(a.declarationDateUtc))
    .slice(0, 12);

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${paragraph(`${plan.countyName} County Hazard Mitigation Plan`, 'Title')}
${paragraph(plan.planTitle, 'Subtitle')}
${paragraph(`Capability demo. Generated ${generatedAtUtc} for ${requestedBy}.`, 'Caption')}
${paragraph('1. Plan Governance and Adoption Metadata', 'Heading1')}
${table(
  ['Field', 'Value'],
  [
    ['County and FIPS', `${plan.countyName} County (${plan.countyFips}) - ${plan.region} Region`],
    ['Plan Status', plan.status],
    ['Adoption Date', day(plan.adoptionDateUtc, 'Pending Adoption')],
    ['Expiration Date', day(plan.expirationDateUtc, 'TBD')],
    ['Plan Coordinator', plan.planCoordinator],
    ['FEMA NRI Composite Score', `${plan.countyRiskScore.toFixed(1)} / 100 (${plan.countyRiskRating})`],
    ['Expected Annual Loss', money(plan.expectedAnnualLossUsd)],
    ['Primary Hazard', plan.primaryHazard],
    ['Last Updated', `${plan.updatedAtUtc.slice(0, 16).replace('T', ' ')} UTC by ${plan.updatedByEmail}`]
  ]
)}
${paragraph('2. Executive Summary and Planning Strategy', 'Heading1')}
${paragraph(plan.executiveSummary, 'Normal')}
${paragraph('3. Hazard Identification and Risk Assessment Sections', 'Heading1')}
${paragraph(`The following hazard profile sections are drawn from the county FEMA National Risk Index model (${hazards.length} evaluated hazards):`, 'Normal')}
${table(
  ['Hazard Type', 'Risk Score', 'Rating', 'Expected Annual Loss', 'Ann. Frequency'],
  hazards.map((hazard) => [
    hazard.hazardType,
    hazard.riskScore.toFixed(1),
    hazard.riskRating,
    money(hazard.expectedAnnualLossUsd),
    `${hazard.annualizedFrequency.toFixed(2)} / yr`
  ])
)}
${paragraph(`4. Linked Mitigation Actions (${projects.length} Tracked)`, 'Heading1')}
${
  projects.length === 0
    ? paragraph('No mitigation actions are currently linked from the project tracker for this county.', 'Normal')
    : table(
        ['Code', 'Action Title', 'Hazard', 'Program and Status', 'Est. Cost', 'BCR'],
        projects.map((project) => [
          project.projectCode,
          project.title,
          project.hazardType,
          `${project.fundingProgram} (${project.status}, ${project.percentComplete}%)`,
          money(project.estimatedCostUsd),
          project.benefitCostRatio.toFixed(2)
        ])
      )
}
${paragraph(`5. Historical FEMA Disaster Context (${disasters.length} Recorded)`, 'Heading1')}
${
  recentDisasters.length === 0
    ? paragraph('No federal disaster declarations recorded in the current OpenFEMA feed for this county.', 'Normal')
    : table(
        ['Declaration #', 'Incident Type', 'Title', 'Date', 'Est. Obligated'],
        recentDisasters.map((disaster) => [
          `${disaster.declarationType}-${disaster.disasterNumber}`,
          disaster.incidentType,
          disaster.title,
          disaster.declarationDateUtc.slice(0, 10),
          money(disaster.femaObligatedUsd)
        ])
      )
}
<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
</w:body></w:document>`;

  return zipStore([
    {
      name: '[Content_Types].xml',
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
    },
    {
      name: '_rels/.rels',
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    },
    {
      name: 'word/_rels/document.xml.rels',
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
    },
    {
      name: 'word/styles.xml',
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="0B2545"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:sz w:val="24"/><w:color w:val="334E68"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="Caption"/><w:rPr><w:i/><w:sz w:val="18"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="0B2545"/></w:rPr></w:style>
</w:styles>`
    },
    { name: 'word/document.xml', text: document }
  ]);
}
