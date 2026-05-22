import PageLoader from '../../components/shared/PageLoader';

const Loader = ({
  text = 'Preparing your dashboard...',
  hint = 'Fetching the latest data from the server.',
  steps = null,
}) => (
  <PageLoader label={text} hint={hint} steps={steps} compact className="w-full" />
);

export default Loader;
