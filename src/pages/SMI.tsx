import NumberQuestionnaire from "../components/NumberQuestionnaire";
import { SMI_RATING_SCALE } from "../data/ratingScales";
import SMIInstructions from "../components/SMIInstructions";
import SMIItems from "../data/SMIItems";
import { submitSMIForm } from "../api/formsFrontend";

const SMI = () => (
  <NumberQuestionnaire
    questionnaire="SMI"
    items={SMIItems}
    instructions={<SMIInstructions />}
    ratingScale={{ title: "SMI Frequency Scale", items: SMI_RATING_SCALE }}
    submitFn={submitSMIForm}
  />
);

export default SMI;
