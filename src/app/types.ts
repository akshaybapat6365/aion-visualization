export type ChapterId = `ch${number}`;

export interface SourceRef {
  work: 'Aion';
  chapterId: ChapterId;
  locator?: string;
  note?: string;
}

export interface ChapterRecord {
  id: ChapterId;
  order: number;
  title: string;
  cluster: string;
  summary: string;
  keyConceptIds: string[];
  relatedChapterIds: ChapterId[];
  learningObjectIds: string[];
  sourceRefs?: SourceRef[];
}
