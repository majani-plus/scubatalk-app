import { fireEvent, render } from '@testing-library/react-native';
import { CodeInput } from '../CodeInput';

test('a pasted code keeps all its digits', async () => {
  const onChange = jest.fn();
  const view = await render(<CodeInput label="Code" value="" onChange={onChange} />);
  const field = view.getByLabelText('Code');
  expect(field.props.maxLength).toBeUndefined();
  await fireEvent.changeText(field, '123 456');
  expect(onChange).toHaveBeenCalledWith('123456');
});
