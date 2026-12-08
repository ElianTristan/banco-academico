import "server-only";

// Institutional default requested by ITSLP; never sent in agent results.
export const TEMPORARY_PASSWORD = process.env.INSTITUTIONAL_TEMPORARY_PASSWORD || "Tec12345!";
