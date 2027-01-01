/** Aramada büyük küçük harf ve aksan fark etmesin: "turkiye" Türkiye'yi bulur. */
export const fold = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
