/** The words that a text puts in quotation marks, without the comma or period that American English sets inside them. */
export const quotedWords = (text: string): string[] => Array.from(text.matchAll(/“([^“”]+)”/g), (match) => match[1].replace(/[,.]$/, ''));
