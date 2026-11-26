const PDFDocument = require('pdfkit');

const LEFT = 50;
const RIGHT = 545;
const DARK = '#1e1b3a';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const monthLabel = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const money = (n) => Number(n).toFixed(2);

// Streams a one-page fee voucher PDF into `res`
module.exports = function writeFeeVoucherPdf(res, { fee, studentName, rollNo, className, currency, overdue }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  doc.pipe(res);

  // Header
  doc.font('Helvetica-Bold').fontSize(20).fillColor(DARK).text('University Management System', LEFT, 50, {
    align: 'center',
    width: RIGHT - LEFT,
  });
  doc.font('Helvetica').fontSize(14).fillColor('#444').text('Fee Voucher', LEFT, 78, {
    align: 'center',
    width: RIGHT - LEFT,
  });
  doc.moveTo(LEFT, 105).lineTo(RIGHT, 105).lineWidth(1.5).strokeColor(DARK).stroke();

  // Voucher + student details
  const info = (label, value, x, y) => {
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#000').text(label, x, y, { width: 80 });
    doc.font('Helvetica').text(String(value), x + 82, y, { width: 165 });
  };
  info('Voucher no.:', fee.voucherNo, LEFT, 125);
  info('Student:', studentName, LEFT, 145);
  info('Class:', className, LEFT, 165);
  info('Issued:', fee.createdAt.toISOString().slice(0, 10), 310, 125);
  info('Roll no.:', rollNo, 310, 145);
  info('Due date:', fee.dueDate, 310, 165);

  // Fee table
  let y = 215;
  doc.rect(LEFT, y, RIGHT - LEFT, 26).fill(DARK);
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#fff');
  doc.text('Description', 55, y + 8);
  doc.text('Period', 300, y + 8);
  doc.text(`Amount (${currency})`, 430, y + 8, { width: 110, align: 'right' });
  y += 26;

  doc.rect(LEFT, y, RIGHT - LEFT, 28).fill('#f3f4f6');
  doc.font('Helvetica').fontSize(11).fillColor('#000');
  doc.text(fee.title, 55, y + 9, { width: 230 });
  doc.text(monthLabel(fee.month), 300, y + 9);
  doc.text(money(fee.amount), 430, y + 9, { width: 110, align: 'right' });
  y += 28;

  doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(1).strokeColor(DARK).stroke();
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#000');
  doc.text('Total payable', 55, y + 10);
  doc.text(`${currency} ${money(fee.amount)}`, 380, y + 10, { width: 160, align: 'right' });
  y += 50;

  // Status badge
  const paid = fee.status === 'paid';
  const label = paid ? `PAID on ${fee.paidDate}` : overdue ? 'UNPAID - OVERDUE' : 'UNPAID';
  const color = paid ? '#166534' : '#991b1b';
  doc.roundedRect(LEFT, y, 230, 36, 6).lineWidth(2).strokeColor(color).stroke();
  doc.font('Helvetica-Bold').fontSize(14).fillColor(color).text(label, LEFT, y + 11, { width: 230, align: 'center' });
  y += 48;
  if (paid) {
    const how =
      fee.paymentMethod === 'card'
        ? `Paid by card ending ${fee.cardLast4}  |  Ref: ${fee.transactionId}`
        : 'Paid in cash at the school office';
    doc.font('Helvetica').fontSize(10).fillColor('#166534').text(how, LEFT, y);
    y += 18;
  }
  y += 10;

  doc.font('Helvetica').fontSize(10).fillColor('#444');
  doc.text('Please keep this voucher as proof of payment.', LEFT, y);

  // Signatures
  const sigY = doc.page.height - 110;
  doc.lineWidth(0.8).strokeColor('#000');
  doc.moveTo(LEFT, sigY).lineTo(LEFT + 150, sigY).stroke();
  doc.moveTo(RIGHT - 150, sigY).lineTo(RIGHT, sigY).stroke();
  doc.font('Helvetica').fontSize(10).fillColor('#444');
  doc.text('Received by', LEFT, sigY + 5, { width: 150, align: 'center' });
  doc.text('Accounts Office', RIGHT - 150, sigY + 5, { width: 150, align: 'center' });
  doc.fontSize(8).fillColor('#888').text(`Generated on ${new Date().toISOString().slice(0, 10)}`, LEFT, sigY + 40, {
    width: RIGHT - LEFT,
    align: 'center',
  });

  doc.end();
};
