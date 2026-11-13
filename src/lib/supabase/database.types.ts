// Generated from the Supabase schema (generate_typescript_types). Do not edit by hand;
// regenerate after migrations. Generic helper types from the generator are omitted.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type CardCategory = "pokemon" | "trainer" | "energy";

type EffectProfile =
  | "none"
  | "holo-classic"
  | "reverse-holo"
  | "holo-full"
  | "full-art-texture"
  | "illustration-rare"
  | "rainbow"
  | "gold"
  | "shiny"
  | "cosmos"
  | "ace-spec";

type CardRow = {
  category: CardCategory;
  effect_profile: EffectProfile;
  effect_profile_auto: EffectProfile;
  has_image: boolean;
  hp: number | null;
  id: string;
  illustrator_id: number | null;
  local_id: string;
  name_en: string;
  rarity_code: string | null;
  regulation_mark: string | null;
  search_text: string;
  set_id: string;
  sort_number: number | null;
  source: string;
  source_updated_at: string | null;
  stage: string | null;
  suffix: string | null;
  trainer_type: string | null;
  types: string[] | null;
  updated_at: string;
  variants: Json | null;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      card_effect_overrides: {
        Row: { card_id: string; effect_profile: EffectProfile; note: string | null; updated_at: string };
        Insert: { card_id: string; effect_profile: EffectProfile; note?: string | null; updated_at?: string };
        Update: Partial<Database["public"]["Tables"]["card_effect_overrides"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "card_effect_overrides_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: true;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
        ];
      };
      card_images: {
        Row: {
          base_url: string;
          card_id: string;
          height: number | null;
          source: string;
          width: number | null;
        };
        Insert: {
          base_url: string;
          card_id: string;
          height?: number | null;
          source: string;
          width?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["card_images"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "card_images_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
        ];
      };
      card_prices: {
        Row: {
          avg30: number | null;
          card_id: string;
          cardmarket_id: number | null;
          reverse_avg30: number | null;
          reverse_trend: number | null;
          source_updated_at: string | null;
          trend: number | null;
          updated_at: string;
        };
        Insert: {
          avg30?: number | null;
          card_id: string;
          cardmarket_id?: number | null;
          reverse_avg30?: number | null;
          reverse_trend?: number | null;
          source_updated_at?: string | null;
          trend?: number | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["card_prices"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "card_prices_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: true;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
        ];
      };
      card_pokemon: {
        /** sort_at and has_image are copied from the card by triggers (never written directly). */
        Row: { card_id: string; dex_id: number; sort_at: string | null; has_image: boolean };
        Insert: { card_id: string; dex_id: number };
        Update: { card_id?: string; dex_id?: number };
        Relationships: [
          {
            foreignKeyName: "card_pokemon_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "card_pokemon_dex_id_fkey";
            columns: ["dex_id"];
            isOneToOne: false;
            referencedRelation: "pokemon";
            referencedColumns: ["dex_id"];
          },
        ];
      };
      cards: {
        Row: CardRow;
        Insert: Partial<CardRow> & Pick<CardRow, "category" | "id" | "local_id" | "name_en" | "set_id">;
        Update: Partial<CardRow>;
        Relationships: [
          {
            foreignKeyName: "cards_illustrator_id_fkey";
            columns: ["illustrator_id"];
            isOneToOne: false;
            referencedRelation: "illustrators";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cards_rarity_code_fkey";
            columns: ["rarity_code"];
            isOneToOne: false;
            referencedRelation: "rarities";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "cards_set_id_fkey";
            columns: ["set_id"];
            isOneToOne: false;
            referencedRelation: "sets";
            referencedColumns: ["id"];
          },
        ];
      };
      collection_items: {
        Row: { added_at: string; card_id: string; user_id: string };
        Insert: { added_at?: string; card_id: string; user_id?: string };
        Update: { added_at?: string; card_id?: string; user_id?: string };
        Relationships: [
          {
            foreignKeyName: "collection_items_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
        ];
      };
      wishlist_items: {
        Row: { added_at: string; card_id: string; user_id: string };
        Insert: { added_at?: string; card_id: string; user_id?: string };
        Update: { added_at?: string; card_id?: string; user_id?: string };
        Relationships: [
          {
            foreignKeyName: "wishlist_items_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
        ];
      };
      tags: {
        Row: { created_at: string; description: string | null; id: number; name_en: string; slug: string };
        Insert: { created_at?: string; description?: string | null; name_en: string; slug: string };
        Update: { created_at?: string; description?: string | null; name_en?: string; slug?: string };
        Relationships: [];
      };
      card_tags: {
        Row: {
          card_id: string;
          confidence: number | null;
          created_at: string;
          reviewed_at: string | null;
          source: string;
          status: string;
          tag_id: number;
        };
        Insert: {
          card_id: string;
          confidence?: number | null;
          created_at?: string;
          reviewed_at?: string | null;
          source: string;
          status?: string;
          tag_id: number;
        };
        Update: {
          card_id?: string;
          confidence?: number | null;
          created_at?: string;
          reviewed_at?: string | null;
          source?: string;
          status?: string;
          tag_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "card_tags_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "card_tags_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
        ];
      };
      themes: {
        Row: {
          active: boolean;
          created_at: string;
          description: string | null;
          id: number;
          slug: string;
          sort_order: number;
          tag_slugs: string[];
          title: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          slug: string;
          sort_order?: number;
          tag_slugs?: string[];
          title: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          slug?: string;
          sort_order?: number;
          tag_slugs?: string[];
          title?: string;
        };
        Relationships: [];
      };
      homepage_sections: {
        Row: { active: boolean; config: Json; id: number; kind: string; position: number };
        Insert: { active?: boolean; config?: Json; kind: string; position?: number };
        Update: { active?: boolean; config?: Json; kind?: string; position?: number };
        Relationships: [];
      };
      upcoming_releases: {
        Row: { created_at: string; id: number; name_en: string; release_date: string };
        Insert: { created_at?: string; name_en: string; release_date: string };
        Update: { created_at?: string; name_en?: string; release_date?: string };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          currency: string;
          display_name: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          currency?: string;
          display_name?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          display_name?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      exchange_rates: {
        Row: { currency: string; per_eur: number; updated_at: string };
        Insert: { currency: string; per_eur: number; updated_at?: string };
        Update: { currency?: string; per_eur?: number; updated_at?: string };
        Relationships: [];
      };
      illustrators: {
        Row: { bio_en: string | null; id: number; name: string; slug: string };
        Insert: { bio_en?: string | null; name: string; slug: string };
        Update: { bio_en?: string | null; name?: string; slug?: string };
        Relationships: [];
      };
      import_runs: {
        Row: {
          error: string | null;
          finished_at: string | null;
          id: number;
          source: string;
          started_at: string;
          stats: Json | null;
          status: string;
        };
        Insert: {
          error?: string | null;
          finished_at?: string | null;
          source: string;
          started_at?: string;
          stats?: Json | null;
          status?: string;
        };
        Update: Partial<Database["public"]["Tables"]["import_runs"]["Insert"]>;
        Relationships: [];
      };
      pokemon: {
        Row: { dex_id: number; evolves_from_dex: number | null; name_en: string; slug: string };
        Insert: { dex_id: number; evolves_from_dex?: number | null; name_en: string; slug: string };
        Update: Partial<Database["public"]["Tables"]["pokemon"]["Insert"]>;
        Relationships: [];
      };
      rarities: {
        Row: { code: string; effect_profile: string; name_en: string; sort_order: number };
        Insert: { code: string; effect_profile?: string; name_en: string; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["rarities"]["Insert"]>;
        Relationships: [];
      };
      series: {
        Row: { id: string; name_en: string; sort_order: number; updated_at: string };
        Insert: { id: string; name_en: string; sort_order: number; updated_at?: string };
        Update: Partial<Database["public"]["Tables"]["series"]["Insert"]>;
        Relationships: [];
      };
      sets: {
        Row: {
          card_count_listed: number;
          card_count_official: number | null;
          card_count_total: number | null;
          card_count_with_image: number;
          id: string;
          logo_url: string | null;
          name_en: string;
          release_date: string | null;
          series_id: string;
          source: string;
          symbol_url: string | null;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["sets"]["Row"]> &
          Pick<Database["public"]["Tables"]["sets"]["Row"], "id" | "name_en" | "series_id">;
        Update: Partial<Database["public"]["Tables"]["sets"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "sets_series_id_fkey";
            columns: ["series_id"];
            isOneToOne: false;
            referencedRelation: "series";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      my_set_progress: {
        Row: { owned: number | null; set_id: string | null };
        Relationships: [];
      };
      illustrator_stats: {
        Row: {
          card_count: number | null;
          id: number | null;
          image_count: number | null;
          name: string | null;
          slug: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: { Args: never; Returns: boolean };
      my_collection_value: {
        Args: never;
        Returns: { owned_eur: number; wishlist_eur: number; priced_owned: number }[];
      };
      recommend_cards: {
        Args: { max_results?: number };
        Returns: { card_id: string; score: number }[];
      };
      search_cards: {
        Args: { max_results?: number; q: string; with_images_only?: boolean };
        Returns: CardRow[];
        SetofOptions: { from: "*"; to: "cards"; isOneToOne: false; isSetofReturn: true };
      };
      tag_counts: {
        Args: never;
        Returns: { tag_id: number; count: number }[];
      };
      tagged_card_count: {
        Args: { tag_slugs: string[] };
        Returns: number;
      };
      tagged_cards: {
        Args: { max_cards: number; skip?: number; tag_slugs: string[] };
        Returns: CardRow[];
        SetofOptions: { from: "*"; to: "cards"; isOneToOne: false; isSetofReturn: true };
      };
      weekly_cards: {
        Args: { max_cards: number; seed: string };
        Returns: CardRow[];
        SetofOptions: { from: "*"; to: "cards"; isOneToOne: false; isSetofReturn: true };
      };
    };
    Enums: {
      card_category: CardCategory;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
