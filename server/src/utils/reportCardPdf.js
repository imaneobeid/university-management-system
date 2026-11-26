const PDFDocument = require('pdfkit');

const LEFT = 50;
const RIGHT = 545;
const COLS = { subject: 55, marks: 270, total: 345, pct: 420, grade: 495 };
const DARK = '#1e1b3a';

// Streams a one-page report card PDF into `res`
module.exports = function writeReportCardPdf(res, { card, studentName, rollNo, className }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  doc.pipe(res);

  // Header
  doc.font('Helvetica-Bold').fontSize(20).fillColor(DARK).text('University Management System', LEFT, 50, {
    align: 'center',
    width: RIGHT - LEFT,
  });
  doc.font('Helvetica').fontSize(14).fillColor('#444').text('Report Card', LEFT, 78, {
    align: 'center',
    width: RIGHT - LEFT,
  });
  doc.moveTo(LEFT, 105).lineTo(RIGHT, 105).lineWidth(1.5).strokeColor(DARK).stroke();

  // Student / exam details
  const info = (label, value, x, y) => {
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#000').text(label, x, y, { width: 70 });
    doc.font('Helvetica').text(String(value), x + 72, y, { width: 175 });
  };
  info('Student:', studentName, LEFT, 125);
  info('Class:', className, LEFT, 145);
  info('Roll no.:', rollNo, 310, 125);
  info('Exam:', card.exam.name, 310, 145);
  if (card.exam.date) info('Date:', card.exam.date, 310, 165);

  // Table header
  let y = 200;
  const header = () => {
    doc.rect(LEFT, y, RIGHT - LEFT, 26).fill(DARK);
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#fff');
    doc.text('Subject', COLS.subject, y + 8);
    doc.text('Marks', COLS.marks, y + 8);
    doc.text('Out of', COLS.total, y + 8);
    doc.text('Percent', COLS.pct, y + 8);
    doc.text('Grade', COLS.grade, y + 8);
    y += 26;
  };
  header();

  // Rows
  card.rows.forEach((r, i) => {
    if (y > doc.page.height - 190) {
      doc.addPage();
      y = 60;
      header();
    }
    if (i % 2 === 0) doc.rect(LEFT, y, RIGHT - LEFT, 24).fill('#f3f4f6');
    doc.font('Helvetica').fontSize(11).fillColor('#000');
    doc.text(r.subject, COLS.subject, y + 7, { width: 200 });
    doc.text(String(r.marks), COLS.marks, y + 7);
    doc.text(String(r.total), COLS.total, y + 7);
    doc.text(`${r.percentage}%`, COLS.pct, y + 7);
    doc.text(r.grade, COLS.grade, y + 7);
    y += 24;
  });

  // Totals row
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(1).strokeColor(DARK).stroke();
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#000');
  doc.text('Total', COLS.subject, y + 8);
  doc.text(String(card.obtained), COLS.marks, y + 8);
  doc.text(String(card.possible), COLS.total, y + 8);
  doc.text(`${card.percentage}%`, COLS.pct, y + 8);
  doc.text(card.grade, COLS.grade, y + 8);
  y += 40;

  // Summary
  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK);
  doc.text(`Overall: ${card.percentage}%   Grade: ${card.grade}`, LEFT, y);
  if (card.rank) doc.text(`Position in class: ${card.rank} of ${card.rankedOf}`, LEFT, y + 20);

  // Signatures
  const sigY = doc.page.height - 110;
  doc.lineWidth(0.8).strokeColor('#000');
  doc.moveTo(LEFT, sigY).lineTo(LEFT + 150, sigY).stroke();
  doc.moveTo(RIGHT - 150, sigY).lineTo(RIGHT, sigY).stroke();
  doc.font('Helvetica').fontSize(10).fillColor('#444');
  doc.text('Class Teacher', LEFT, sigY + 5, { width: 150, align: 'center' });
  doc.text('Principal', RIGHT - 150, sigY + 5, { width: 150, align: 'center' });
  doc.fontSize(8).fillColor('#888').text(`Generated on ${new Date().toISOString().slice(0, 10)}`, LEFT, sigY + 40, {
    width: RIGHT - LEFT,
    align: 'center',
  });

  doc.end();
};
