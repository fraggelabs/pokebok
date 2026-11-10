import Form from "next/form";
import type { Ref } from "react";
import { buttonClasses } from "@/components/ui/button";
import { SearchIcon } from "@/components/ui/icons";

/**
 * The card search box: a GET form to "/search", whose ?q= that page turns into results, navigating
 * client-side. The same box sits on the homepage and drops down from the header's search button.
 */
export function SearchBar({
  id,
  inputId,
  defaultValue = "",
  className = "",
  inputRef,
  onSubmit,
}: {
  id?: string;
  inputId: string;
  defaultValue?: string;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
  onSubmit?: () => void;
}) {
  return (
    <Form id={id} action="/search" role="search" className={className} onSubmit={onSubmit}>
      <label htmlFor={inputId} className="sr-only">
        Search cards
      </label>
      <div className="flex items-center gap-3 rounded-corner border border-border-strong bg-surface-raised py-1 pr-1 pl-5 text-text shadow-card transition focus-within:border-focus focus-within:shadow-card-hover">
        <SearchIcon className="size-5 shrink-0 text-text-subtle" />
        <input
          ref={inputRef}
          id={inputId}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Pokémon, illustrator, scene, anything…"
          maxLength={100}
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-text-subtle"
        />
        <button type="submit" className={buttonClasses("primary", "md", "rounded-corner-inner")}>
          Search
        </button>
      </div>
    </Form>
  );
}
