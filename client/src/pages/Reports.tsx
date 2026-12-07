import React, { useState, useEffect } from 'react';
import { reportsApi, clientsApi } from '../lib/api';
import { Client } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { BarChart3, Download, Search, Calendar, FileSpreadsheet, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

type ReportType = 'invoices' | 'orders' | 'stock';

export default function Reports() {
  const { currentRole } = useAuth();
  const [activeTab, setActiveTab] = useState<ReportType>('invoices');
  const [clients, setClients] = useState<Client[]>([]);

  // Filter States
  const [clientId, setClientId] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Results State
  const [dataList, setDataList] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDependencies = async () => {
    try {
      const { data } = await clientsApi.list();
      if (data.success) setClients(data.data);
    } catch (err) {
      console.error('Failed to load clients list');
    }
  };

  const fetchReportData = async () => {
    setIsLoading(true);
    try {
      const params = {
        clientId: clientId || undefined,
        status: status || undefined,
        from: from || undefined,
        to: to || undefined,
      };

      if (activeTab === 'invoices') {
        const { data } = await reportsApi.invoices(params);
        if (data.success) setDataList(data.data);
      } else if (activeTab === 'orders') {
        const { data } = await reportsApi.orders(params);
        if (data.success) setDataList(data.data);
      } else if (activeTab === 'stock') {
        const { data } = await reportsApi.stock();
        if (data.success) setDataList(data.data);
      }
    } catch (err) {
      toast.error('Failed to load report data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDependencies();
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [activeTab, clientId, status, from, to]);

  // Export to CSV Function
  const exportToCSV = () => {
    if (dataList.length === 0) {
      toast.error('No data available to export');
      return;
    }

    let headers: string[] = [];
    let rows: string[][] = [];

    if (activeTab === 'invoices') {
      headers = ['Invoice Number', 'Client Name', 'Status', 'Currency', 'Subtotal', 'VAT Total', 'Grand Total', 'Created At'];
      rows = dataList.map(inv => [
        inv.invoiceNumber,
        inv.client?.name || '—',
        inv.status,
        inv.currency,
        String(inv.subtotal),
        String(inv.vatTotal),
        String(inv.grandTotal),
        new Date(inv.createdAt).toLocaleDateString()
      ]);
    } else if (activeTab === 'orders') {
      headers = ['Order Date', 'Client Name', 'Status', 'Logged By', 'Created At'];
      rows = dataList.map(ord => [
        new Date(ord.orderDate).toLocaleDateString(),
        ord.client?.name || '—',
        ord.status,
        ord.createdByUser?.name || '—',
        new Date(ord.createdAt).toLocaleDateString()
      ]);
    } else if (activeTab === 'stock') {
      headers = ['Item Name', 'UOM', 'Unit Price', 'VAT Category', 'Qty On Hand', 'Last Updated'];
      rows = dataList.map(st => [
        st.item?.itemName || '—',
        st.item?.uom || '—',
        String(st.item?.unitPrice || 0),
        st.item?.vatCategory || '—',
        String(st.quantityOnHand),
        new Date(st.updatedAt).toLocaleDateString()
      ]);
    }

    const csvContent = "data:text/csv;charset=utf-8,"
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Report_${activeTab}_${new Date().toISOString().substring(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV Export downloaded!');
  };

  // Export to PDF Function
  const exportToPDF = () => {
    if (dataList.length === 0) {
      toast.error('No data available to export');
      return;
    }

    const doc = new jsPDF();
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(`ApexFlow ERP — ${activeTab.toUpperCase()} REPORT`, 14, 20);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 26);

    let tableHeaders: string[] = [];
    let tableRows: any[][] = [];

    if (activeTab === 'invoices') {
      tableHeaders = ['Inv No.', 'Client', 'Status', 'Subtotal', 'VAT', 'Grand Total', 'Date'];
      tableRows = dataList.map(inv => [
        inv.invoiceNumber,
        inv.client?.name || '—',
        inv.status,
        `${inv.currency} ${Number(inv.subtotal).toLocaleString()}`,
        `${inv.currency} ${Number(inv.vatTotal).toLocaleString()}`,
        `${inv.currency} ${Number(inv.grandTotal).toLocaleString()}`,
        new Date(inv.createdAt).toLocaleDateString()
      ]);
    } else if (activeTab === 'orders') {
      tableHeaders = ['Order Date', 'Client', 'Status', 'Logged By', 'Created At'];
      tableRows = dataList.map(ord => [
        new Date(ord.orderDate).toLocaleDateString(),
        ord.client?.name || '—',
        ord.status,
        ord.createdByUser?.name || '—',
        new Date(ord.createdAt).toLocaleDateString()
      ]);
    } else if (activeTab === 'stock') {
      tableHeaders = ['Item Name', 'UOM', 'Selling Rate', 'VAT Class', 'Qty On Hand', 'Last Updated'];
      tableRows = dataList.map(st => [
        st.item?.itemName || '—',
        st.item?.uom || '—',
        `KES ${Number(st.item?.unitPrice || 0).toLocaleString()}`,
        st.item?.vatCategory === 'VAT_16' ? '16%' : '0%',
        Number(st.quantityOnHand).toLocaleString(),
        new Date(st.updatedAt).toLocaleDateString()
      ]);
    }

    autoTable(doc, {
      head: [tableHeaders],
      body: tableRows,
      startY: 32,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [30, 58, 138] }, // Navy
      alternateRowStyles: { fillColor: [240, 244, 255] }
    });

    doc.save(`Report_${activeTab}_${new Date().toISOString().substring(0,10)}.pdf`);
    toast.success('PDF Report downloaded!');
  };

  if (currentRole !== 'CEO' && currentRole !== 'ADMIN') {
    return (
      <div className="glass-panel text-center" style={{ padding: 40, marginTop: 40 }}>
        <p style={{ color: 'var(--text-secondary)' }}>You must be a CEO or Administrator to view corporate reports.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Corporate Reports</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Analyze financial revenue, sales logs, and warehouse inventory valuation ledger reports.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={exportToCSV} className="btn btn-secondary" style={{ gap: 6, fontSize: 13 }}>
            <FileSpreadsheet size={16} /> Export CSV
          </button>
          <button onClick={exportToPDF} className="btn btn-primary" style={{ gap: 6, fontSize: 13 }}>
            <FileText size={16} /> Export PDF
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 12, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
        <button
          onClick={() => { setActiveTab('invoices'); setDataList([]); }}
          className={`btn ${activeTab === 'invoices' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: 13 }}
        >
          Invoices Summary
        </button>
        <button
          onClick={() => { setActiveTab('orders'); setDataList([]); }}
          className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: 13 }}
        >
          Inbound Sales Orders
        </button>
        <button
          onClick={() => { setActiveTab('stock'); setDataList([]); }}
          className={`btn ${activeTab === 'stock' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: 13 }}
        >
          Stock Valuation Report
        </button>
      </div>

      {/* Filters (Invoices & Orders Only) */}
      {activeTab !== 'stock' && (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', background: 'rgba(255,255,255,0.02)', padding: 16, border: '1px solid var(--border)', borderRadius: 12 }}>
          <div className="form-group" style={{ minWidth: 160 }}>
            <label className="form-label" style={{ fontSize: 11 }}>Client</label>
            <select
              className="form-input"
              style={{ height: 32, padding: '0 8px', fontSize: 12 }}
              value={clientId}
              onChange={e => setClientId(e.target.value)}
            >
              <option value="">All Clients</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ minWidth: 140 }}>
            <label className="form-label" style={{ fontSize: 11 }}>Status</label>
            <select
              className="form-input"
              style={{ height: 32, padding: '0 8px', fontSize: 12 }}
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              {activeTab === 'invoices' ? (
                <>
                  <option value="DRAFT">Draft</option>
                  <option value="SENT">Sent</option>
                  <option value="PAID">Paid</option>
                  <option value="OVERDUE">Overdue</option>
                </>
              ) : (
                <>
                  <option value="RECEIVED">Received</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="FULFILLED">Fulfilled</option>
                </>
              )}
            </select>
          </div>

          <div className="form-group" style={{ minWidth: 140 }}>
            <label className="form-label" style={{ fontSize: 11 }}>From Date</label>
            <input
              type="date"
              className="form-input"
              style={{ height: 32, padding: '0 8px', fontSize: 12 }}
              value={from}
              onChange={e => setFrom(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ minWidth: 140 }}>
            <label className="form-label" style={{ fontSize: 11 }}>To Date</label>
            <input
              type="date"
              className="form-input"
              style={{ height: 32, padding: '0 8px', fontSize: 12 }}
              value={to}
              onChange={e => setTo(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Output Grid */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '30vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : dataList.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No records found matching current query filters.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table" style={{ fontSize: 13 }}>
              {activeTab === 'invoices' && (
                <>
                  <thead>
                    <tr>
                      <th>Invoice No.</th>
                      <th>Client Name</th>
                      <th>Subtotal</th>
                      <th>VAT Total</th>
                      <th>Grand Total</th>
                      <th>Status</th>
                      <th>Date Generated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataList.map((inv: any) => (
                      <tr key={inv.id}>
                        <td style={{ fontWeight: 700 }}>{inv.invoiceNumber}</td>
                        <td>{inv.client?.name}</td>
                        <td>KES {Number(inv.subtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td>KES {Number(inv.vatTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td style={{ fontWeight: 600 }}>KES {Number(inv.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td>
                          <span className={`badge ${
                            inv.status === 'PAID' ? 'badge-success' :
                            inv.status === 'OVERDUE' ? 'badge-danger' : 'badge-warning'
                          }`}>
                            {inv.status}
                          </span>
                        </td>
                        <td>{new Date(inv.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </>
              )}

              {activeTab === 'orders' && (
                <>
                  <thead>
                    <tr>
                      <th>Order Date</th>
                      <th>Client Name</th>
                      <th>Fulfillment Status</th>
                      <th>Registered By</th>
                      <th>Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataList.map((ord: any) => (
                      <tr key={ord.id}>
                        <td>{new Date(ord.orderDate).toLocaleDateString()}</td>
                        <td>{ord.client?.name}</td>
                        <td>
                          <span className={`badge ${
                            ord.status === 'FULFILLED' ? 'badge-success' :
                            ord.status === 'PROCESSING' ? 'badge-warning' : 'badge-info'
                          }`}>
                            {ord.status}
                          </span>
                        </td>
                        <td>{ord.createdByUser?.name}</td>
                        <td>{new Date(ord.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </>
              )}

              {activeTab === 'stock' && (
                <>
                  <thead>
                    <tr>
                      <th>Item Name</th>
                      <th>UOM</th>
                      <th>Standard Price</th>
                      <th>VAT Rate</th>
                      <th>Quantity On Hand</th>
                      <th>Asset Valuation</th>
                      <th>Last Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataList.map((st: any) => {
                      const valuation = Number(st.quantityOnHand) * Number(st.item?.unitPrice || 0);
                      return (
                        <tr key={st.id}>
                          <td style={{ fontWeight: 600 }}>{st.item?.itemName}</td>
                          <td><code>{st.item?.uom}</code></td>
                          <td>KES {Number(st.item?.unitPrice || 0).toLocaleString()}</td>
                          <td>{st.item?.vatCategory === 'VAT_16' ? '16%' : '0%'}</td>
                          <td style={{ fontWeight: 700 }}>{Number(st.quantityOnHand).toLocaleString()}</td>
                          <td style={{ fontWeight: 700, color: 'var(--accent-emerald)' }}>
                            KES {valuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>
                          <td>{new Date(st.updatedAt).toLocaleDateString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
