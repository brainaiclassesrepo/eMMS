"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Image as ImageIcon, ListTree, Sparkles, ClipboardList, GraduationCap, Presentation, Plus, X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { PdfViewer } from "@/components/library/pdf-viewer";
import { subjectStyle } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { saveTopics } from "../../actions";

type Chapter = { id: string; book_id: string; subject_id: string | null; number: number; title: string; page_count: number | null; text_content: string | null; status: string; bookTitle: string };

export function ChapterView({ chapter, topics, pdfUrl, linkedRefs }: { chapter: Chapter; topics: { id: string; title: string }[]; pdfUrl: string | null; linkedRefs: number }) {
  const { subjects } = useApp();
  const s = subjects.find((x) => x.id === chapter.subject_id);
  const st = subjectStyle(s?.color);
  const [tab, setTab] = useState<"pages" | "text">(pdfUrl ? "pages" : "text");
  const [list, setList] = useState(topics.map((t) => t.title));
  const [newTopic, setNewTopic] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const q = `subject=${chapter.subject_id}&chapters=${chapter.id}`;

  return (
    <div className="space-y-5">
      <Link href={`/library/${chapter.book_id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />{chapter.bookTitle}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <div className={cn("flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-extrabold", st.soft, st.text)}>{chapter.number}</div>
        <div className="flex-1"><h1 className="text-2xl font-extrabold">{chapter.title}</h1><p className="text-sm text-muted">{s?.name} · {chapter.page_count ?? "?"} pages{linkedRefs ? ` · +${linkedRefs} passages from your uploads` : ""}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/create/explainer?${q}`}><Button><Presentation className="h-4 w-4" />Explain this chapter</Button></Link>
        <Link href={`/create/worksheet?${q}`}><Button variant="secondary"><ClipboardList className="h-4 w-4" />Worksheet</Button></Link>
        <Link href={`/create/cheat-sheet?${q}`}><Button variant="secondary"><Sparkles className="h-4 w-4" />Cheat sheet</Button></Link>
        <Link href={`/create/exam?${q}`}><Button variant="secondary"><GraduationCap className="h-4 w-4" />Exam</Button></Link>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <Tabs value={tab} onChange={setTab} options={[...(pdfUrl ? [{ value: "pages" as const, label: <span className="flex items-center gap-1.5"><ImageIcon className="h-4 w-4" />Pages</span> }] : []), { value: "text" as const, label: <span className="flex items-center gap-1.5"><FileText className="h-4 w-4" />Text</span> }]} />
          {tab === "pages" && pdfUrl ? <PdfViewer url={pdfUrl} /> : (
            <Card><CardBody className="max-h-[70vh] overflow-y-auto whitespace-pre-wrap pt-5 text-[15px] leading-relaxed">{chapter.text_content?.replace(/\f/g, "\n— page break —\n") || "No text yet. Process this chapter from the book page."}</CardBody></Card>
          )}
        </div>
        <Card className="self-start">
          <CardHeader><CardTitle className="flex items-center gap-2"><ListTree className="h-5 w-5 text-primary" />Topics</CardTitle></CardHeader>
          <CardBody className="space-y-2">
            {list.length === 0 && <p className="text-sm text-muted">No topics found. Add the chapter's main topics so you can pick them in the generators.</p>}
            {list.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input value={t} onChange={(e) => setList(list.map((x, j) => (j === i ? e.target.value : x)))} className="h-10 text-sm" aria-label={`Topic ${i + 1}`} />
                <button onClick={() => setList(list.filter((_, j) => j !== i))} className="rounded-lg p-2 hover:bg-bg-soft" aria-label="Remove topic"><X className="h-4 w-4" /></button>
              </div>
            ))}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newTopic.trim()) { setList([...list, newTopic.trim()]); setNewTopic(""); } }}>
              <Input value={newTopic} onChange={(e) => setNewTopic(e.target.value)} placeholder="Add a topic" className="h-10 text-sm" />
              <Button size="icon" variant="outline" aria-label="Add topic"><Plus className="h-4 w-4" /></Button>
            </form>
            <Button className="w-full" loading={pending} onClick={() => start(async () => { const r = await saveTopics(chapter.id, list); toast(r.ok ? "Topics saved" : r.error, r.ok ? "success" : "error"); })}>Save topics</Button>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
