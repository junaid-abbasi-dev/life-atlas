import { pipeline } from "@huggingface/transformers"

let answerer = null

function getAnswerer() {
  if (!answerer) {
    answerer = pipeline(
      "question-answering",
      "Xenova/distilbert-base-uncased-distilled-squad",
      { dtype: "q8" }
    )
  }
  return answerer
}

export default getAnswerer