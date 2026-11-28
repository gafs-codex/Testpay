export const CATEGORIES = [
    { value: "not_received", label: "Payment not received" },
    { value: "wrong_amount", label: "Wrong amount" },
    { value: "duplicate", label: "Charged or sent twice" },
    { value: "unauthorized", label: "I didn't make this" },
    { value: "other", label: "Something else" },
];

export const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label ?? value;