import NumberQuestionnaire from "../components/NumberQuestionnaire";
import { YSQ_RATING_SCALE } from "../data/ratingScales";
import YSQInstructions from "../components/YSQInstructions";
import YSQAllItems from "../data/YSQAllItems";
import { submitYSQForm } from "../api/formsFrontend";

const YSQ = () => (
  <NumberQuestionnaire
    questionnaire="YSQ"
    items={YSQAllItems}
    instructions={<YSQInstructions />}
    ratingScale={{ title: "YSQ Rating Scale", items: YSQ_RATING_SCALE }}
    submitFn={submitYSQForm}
  />
);

export default YSQ;
