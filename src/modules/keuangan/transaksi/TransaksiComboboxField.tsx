import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";

export type TransaksiComboboxOption = { value: string; label: string };

/** Searchable single-select combobox bound to a string entity ID field. */
export function TransaksiComboboxField({
  id,
  label,
  placeholder,
  emptyMessage,
  description,
  options,
  value,
  onChange,
  onBlur,
  showClear = false,
  isInvalid = false,
  errors,
}: {
  id: string;
  label: string;
  placeholder: string;
  emptyMessage: string;
  description?: string;
  options: TransaksiComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  showClear?: boolean;
  isInvalid?: boolean;
  errors?: Array<{ message?: string } | undefined>;
}) {
  const selected = options.find((opt) => opt.value === value) ?? null;

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        items={options}
        value={selected}
        onValueChange={(opt) => onChange(opt?.value ?? "")}
        isItemEqualToValue={(item, val) => item.value === val.value}
        autoHighlight
      >
        <ComboboxInput
          id={id}
          placeholder={placeholder}
          showClear={showClear}
          onBlur={onBlur}
          aria-invalid={isInvalid}
        />
        <ComboboxContent>
          <ComboboxEmpty>{emptyMessage}</ComboboxEmpty>
          <ComboboxList>
            {(item: TransaksiComboboxOption) => (
              <ComboboxItem key={item.value} value={item}>
                <span className="max-w-full whitespace-normal">{item.label}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {description && <FieldDescription>{description}</FieldDescription>}
      {isInvalid && <FieldError errors={errors} />}
    </Field>
  );
}
