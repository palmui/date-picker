import { DatePicker as WheelWidget, CalendarDatePicker as CalendarWidget, TimePicker as TimeWidget, createPeriodPicker, type DatePickerWidgetOptions, type CalendarDatePickerOptions, type TimePickerOptions, type PeriodPickerConfiguration } from '@shelamkoff/date-picker';

/** The engine owns its native DOM. Palm's token classes wrap the engine without copying its implementation. */
function mount<Widget extends {destroy():void}>(host:HTMLElement,create:(element:HTMLElement)=>Widget):{readonly element:HTMLDivElement;readonly widget:Widget;destroy():void}{
  const root=host.ownerDocument.createElement('div');root.className='palm-ui-date-picker palm-ui-field-appearance--filled';host.append(root);
  let widget:Widget;try{widget=create(root);}catch(error){root.remove();throw error;}
  let disposed=false;return {element:root,widget,destroy(){if(disposed)return;disposed=true;try{widget.destroy();}finally{root.remove();}}};
}
export function mountWheelDatePicker(host:HTMLElement,options:DatePickerWidgetOptions={}){return mount(host,element=>new WheelWidget(element,options));}
export function mountCalendarDatePicker(host:HTMLElement,options:CalendarDatePickerOptions={}){return mount(host,element=>new CalendarWidget(element,options));}
export function mountTimePicker(host:HTMLElement,options:TimePickerOptions={}){return mount(host,element=>new TimeWidget(element,options));}
export function mountPeriodPicker(host:HTMLElement,options:PeriodPickerConfiguration){return mount(host,element=>createPeriodPicker(element,options));}
