import { render, screen, fireEvent } from '@testing-library/react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';

describe('RadioGroup Component', () => {
  it('renders radio buttons correctly', () => {
    render(
      <RadioGroup defaultValue="option1">
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="option1" id="option1" />
          <Label htmlFor="option1">Option 1</Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="option2" id="option2" />
          <Label htmlFor="option2">Option 2</Label>
        </div>
      </RadioGroup>
    );

    expect(screen.getByLabelText('Option 1')).toBeInTheDocument();
    expect(screen.getByLabelText('Option 2')).toBeInTheDocument();
  });

  it('selects the correct option when clicked', () => {
    const handleChange = jest.fn();

    render(
      <RadioGroup defaultValue="option1" onValueChange={handleChange}>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="option1" id="option1" />
          <Label htmlFor="option1">Option 1</Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="option2" id="option2" />
          <Label htmlFor="option2">Option 2</Label>
        </div>
      </RadioGroup>
    );

    const option2 = screen.getByLabelText('Option 2');
    fireEvent.click(option2);

    expect(handleChange).toHaveBeenCalledWith('option2');
  });

  it('has correct CSS classes for theme support', () => {
    const { container } = render(
      <RadioGroup defaultValue="option1">
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="option1" id="option1" />
          <Label htmlFor="option1">Option 1</Label>
        </div>
      </RadioGroup>
    );

    const radioButton = container.querySelector('[role="radio"]');
    expect(radioButton).toHaveClass('border-primary');
    expect(radioButton).toHaveClass('text-primary');
  });

  it('displays indicator circle when selected', () => {
    const { container } = render(
      <RadioGroup defaultValue="option1">
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="option1" id="option1" />
          <Label htmlFor="option1">Option 1</Label>
        </div>
      </RadioGroup>
    );

    const indicator = container.querySelector('[data-state="checked"]');
    expect(indicator).toBeInTheDocument();
  });
});