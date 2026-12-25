import source from '../../data/aion-core/ideas.json';

export type IdeaGroupId = 'person' | 'whole' | 'light' | 'sky' | 'work' | 'gnosis' | 'four';

export interface IdeaGroup {
  id: IdeaGroupId;
  name: string;
  sentence: string;
}

export interface IdeaNeighbour {
  id: string;
  /** Joins the two names: "Shadow" + "is met first in" + "Projection". */
  words: string;
}

export interface Idea {
  id: string;
  name: string;
  group: IdeaGroupId;
  /** A few words that say what it is. */
  short: string;
  meaning: string;
  /** What Jung does with the idea in this book. */
  inAion: string;
  chapters: readonly number[];
  paragraphs: readonly number[];
  neighbours: readonly IdeaNeighbour[];
}

const { groups, ideas } = source as unknown as { groups: IdeaGroup[]; ideas: Idea[] };

const byId = new Map(ideas.map((idea) => [idea.id, idea]));
const groupById = new Map(groups.map((group) => [group.id, group]));

export const getIdeas = (): readonly Idea[] => ideas;
export const getIdeaGroups = (): readonly IdeaGroup[] => groups;
export const getIdea = (id: string | null | undefined): Idea | null => (id && byId.get(id)) || null;
export const getIdeaGroup = (id: IdeaGroupId): IdeaGroup => groupById.get(id) as IdeaGroup;
export const getIdeaRoute = (id: string): string => `/atlas#${id}`;

/** Every idea in the order of the alphabet. */
export const getIdeasFromAToZ = (): Idea[] => [...ideas].sort((a, b) => a.name.localeCompare(b.name, 'en'));

const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** The idea that a term of a chapter names, if there is one: "Original Man (Anthropos)" is the Original Man. */
export function findIdeaByTerm(term: string): Idea | null {
  const words = plain(term.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' '));
  return ideas.find((idea) => plain(idea.name) === words || idea.id.replace(/-/g, ' ') === words.replace(/-/g, ' ')) ?? null;
}

/** Letters and digits only, with a space before every word and one at the end. */
const spaced = (text: string): string => ` ${plain(text.replace(/[^\p{L}\p{M}\d]+/gu, ' '))} `;

/** Ideas that fit what somebody types: first by their name or their address ("God-image" is the Image of God), then by the words that are said about them. */
export function searchIdeas(query: string): Idea[] {
  const word = plain(spaced(query));
  if (!word) return [];
  /* in the texts a short word has to be there as it is, a longer one may still be growing */
  const inText = word.length < 4 ? ` ${word} ` : ` ${word}`;
  const rank = (idea: Idea): number => {
    const name = spaced(idea.name);
    if (name.startsWith(` ${word}`)) return 0;
    if (name.includes(` ${word}`) || spaced(idea.id).includes(` ${word}`)) return 1;
    if (name.includes(word)) return 2;
    if (word.length < 3) return 9;
    if (spaced(idea.short).includes(inText)) return 3;
    return spaced(`${idea.meaning} ${idea.inAion}`).includes(inText) ? 4 : 9;
  };
  return ideas
    .map((idea) => ({ idea, order: rank(idea) }))
    .filter(({ order }) => order < 9)
    .sort((a, b) => a.order - b.order || a.idea.name.localeCompare(b.idea.name, 'en'))
    .map(({ idea }) => idea);
}
