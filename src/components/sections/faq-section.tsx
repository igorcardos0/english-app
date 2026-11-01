import { Accordion, AccordionItem } from "@/components/ui/accordion";

export type FaqItem = { question: string; answer: string };

/** FAQ em coluna de leitura (`size.container-reading`), Accordion nativo (zero JS). */
export function FaqSection({
  id,
  title,
  items,
}: {
  id: string;
  title: string;
  items: readonly FaqItem[];
}) {
  return (
    <section aria-labelledby={id} className="mx-auto w-full max-w-reading px-gutter py-section">
      <h2 id={id} tabIndex={-1} className="mb-6 type-h2 text-fg">
        {title}
      </h2>
      <Accordion>
        {items.map((item) => (
          <AccordionItem key={item.question} title={item.question}>
            <p>{item.answer}</p>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
