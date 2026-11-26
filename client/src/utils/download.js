import api from '../api';

// Downloads a student's report card PDF (the request carries the login token)
export async function downloadReportCard(examId, studentId, filename = 'report-card.pdf') {
  try {
    const res = await api.get('/results/report-card/pdf', {
      params: { exam: examId, student: studentId },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    window.alert('Could not download the report card. Make sure marks have been entered.');
  }
}

// Downloads a fee voucher PDF
export async function downloadVoucher(feeId, filename = 'fee-voucher.pdf') {
  try {
    const res = await api.get(`/fees/${feeId}/voucher/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    window.alert('Could not download the voucher.');
  }
}
