export interface PublicTeacher {
  id: string;
  full_name: string;
  specialization: string | null;
  credentials: string | null;
  bio: string | null;
  photo_url: string | null;
}

export interface PublicNotice {
  id: string;
  title: string;
  body: string;
  date?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
}
