/**
 * MongoDB document shape stored in the "images" collection.
 * Mirrors PixabayHit; kept as a separate type to allow schema evolution
 * (e.g. adding derived/enriched fields) without touching the shared Pixabay contract.
 */
export interface ImageDocument {
  id: number;
  pageURL: string;
  type: string;
  tags: string;
  previewURL: string;
  webformatURL: string;
  largeImageURL: string;
  views: number;
  downloads: number;
  likes: number;
  comments: number;
  user_id: number;
  user: string;
  userImageURL: string;
}
