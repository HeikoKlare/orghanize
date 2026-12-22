export const run = (props: { t: string }) => {
  document.body.innerHTML = props.t;
  eval(props.t);
};
