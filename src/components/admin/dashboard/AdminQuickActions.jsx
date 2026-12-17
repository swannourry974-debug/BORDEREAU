import React, { useState } from 'react';
import { FileImage, FileText, Search, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { downloadApplicationPagesPdf, downloadApplicationPagesPng } from '@/lib/adminPagesPdf';
import { useLang } from '@/lib/LangContext';

export default function AdminQuickActions({ query, onQueryChange, results, users, stats }) {
  const { t, lang } = useLang();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [pdfFeedback, setPdfFeedback] = useState('');
  const [pngFeedback, setPngFeedback] = useState('');
  const [pngLoading, setPngLoading] = useState(false);
  const sendAlert = async () => {
    if (!message.trim()) return;
    setSending(true); setFeedback('');
    try {
      const response = await base44.functions.invoke('envoyerAlerteAdmin', { message: message.trim() });
      const recipients = response.data?.recipients || 0;
      setFeedback(t(recipients > 1 ? 'adm_quick_alert_sent_plural' : 'adm_quick_alert_sent', { n: recipients }));
      setMessage('');
    } catch {
      setFeedback(t('adm_quick_alert_failed'));
    }
    setSending(false);
  };

  const downloadPagesPdf = () => {
    downloadApplicationPagesPdf({ stats, lang, t });
    setPdfFeedback(t('adm_quick_pdf_feedback'));
  };

  const downloadPagesPng = async () => {
    setPngLoading(true);
    setPngFeedback(t('adm_quick_png_preparing'));
    await downloadApplicationPagesPng({ stats, lang, t });
    setPngFeedback(t('adm_quick_png_ready'));
    setPngLoading(false);
  };
  return (
    <Card className="bg-papier border-bordeaux/20">
      <CardHeader><CardTitle className="font-heading text-bordeaux">{t('adm_quick_title')}</CardTitle></CardHeader>
      <CardContent className="grid xl:grid-cols-[1fr_300px_340px] gap-5">
        <div><div className="relative"><Search className="absolute left-3 top-3 text-bordeaux/45" size={18} /><Input value={query} onChange={e => onQueryChange(e.target.value)} placeholder={t('adm_quick_search_placeholder')} className="pl-10 min-h-[44px] bg-creme border-bordeaux/20 text-bordeaux" /></div>{query.trim().length > 1 && <div className="mt-3 space-y-2">{results.length === 0 ? <div className="text-bordeaux/50 italic p-4 bg-creme rounded-xl">{t('adm_no_results')}</div> : results.map((r, i) => <div key={`${r.type}-${i}`} className="bg-creme border border-bordeaux/10 rounded-xl p-3"><div className="font-ui text-[10px] uppercase tracking-[1.5px] text-cta">{r.type}</div><div className="text-bordeaux font-medium">{r.title}</div><div className="text-sm text-bordeaux/55">{r.meta}</div></div>)}</div>}</div>
        <div className="bg-creme border border-bordeaux/15 rounded-xl p-4"><div className="font-ui text-[11px] uppercase tracking-[2px] text-bordeaux/60 mb-2">{t('adm_quick_export_title')}</div><p className="text-sm text-bordeaux/60 italic mb-4">{t('adm_quick_export_desc')}</p>{pdfFeedback && <p className="text-sm text-green-700 mb-2">{pdfFeedback}</p>}{pngFeedback && <p className="text-sm text-green-700 mb-2">{pngFeedback}</p>}<div className="space-y-2"><Button onClick={downloadPagesPdf} className="w-full min-h-[44px] bg-cta hover:bg-cta-dark text-cta-foreground"><FileText size={16} className="mr-2" />{t('adm_quick_export_pdf')}</Button><Button onClick={downloadPagesPng} disabled={pngLoading} className="w-full min-h-[44px] bg-bordeaux hover:bg-bordeaux-dark text-papier"><FileImage size={16} className="mr-2" />{pngLoading ? t('adm_quick_png_preparing') : t('adm_quick_export_png')}</Button></div></div>
        <div className="bg-creme border border-bordeaux/15 rounded-xl p-4"><div className="font-ui text-[11px] uppercase tracking-[2px] text-bordeaux/60 mb-2">{t('adm_quick_global_alert')}</div><textarea value={message} onChange={e => setMessage(e.target.value)} rows={4} placeholder={t('adm_quick_alert_placeholder')} className="w-full bg-papier border border-bordeaux/20 p-3 text-sm text-bordeaux" />{feedback && <p className="text-sm text-green-700 mt-2">{feedback}</p>}<Button disabled={sending || !message.trim() || users.length === 0} onClick={sendAlert} className="w-full mt-3 min-h-[44px] bg-cta hover:bg-cta-dark text-cta-foreground"><Send size={16} className="mr-2" />{sending ? t('adm_quick_sending') : t('adm_quick_send_alert')}</Button></div>
      </CardContent>
    </Card>
  );
}
