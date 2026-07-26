import { createRequire } from "node:module";
import { BrowserWindow, Menu, Notification, Tray, app, dialog, globalShortcut, ipcMain, nativeImage, screen, shell } from "electron";
import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/constants.js
/**
* @constant
* @name daysInYear
* @summary Days in 1 year.
*
* @description
* How many days in a year.
*
* One years equals 365.2425 days according to the formula:
*
* > Leap year occurs every 4 years, except for years that are divisible by 100 and not divisible by 400.
* > 1 mean year = (365+1/4-1/100+1/400) days = 365.2425 days
*/
var daysInYear = 365.2425;
-(Math.pow(10, 8) * 24 * 60 * 60 * 1e3);
/**
* @constant
* @name millisecondsInWeek
* @summary Milliseconds in 1 week.
*/
var millisecondsInWeek = 6048e5;
/**
* @constant
* @name millisecondsInDay
* @summary Milliseconds in 1 day.
*/
var millisecondsInDay = 864e5;
/**
* @constant
* @name millisecondsInMinute
* @summary Milliseconds in 1 minute
*/
var millisecondsInMinute = 6e4;
/**
* @constant
* @name secondsInDay
* @summary Seconds in 1 day.
*/
var secondsInDay = 3600 * 24;
secondsInDay * 7;
secondsInDay * daysInYear / 12 * 3;
/**
* @constant
* @name constructFromSymbol
* @summary Symbol enabling Date extensions to inherit properties from the reference date.
*
* The symbol is used to enable the `constructFrom` function to construct a date
* using a reference date and a value. It allows to transfer extra properties
* from the reference date to the new date. It's useful for extensions like
* [`TZDate`](https://github.com/date-fns/tz) that accept a time zone as
* a constructor argument.
*/
var constructFromSymbol = Symbol.for("constructDateFrom");
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/constructFrom.js
/**
* @name constructFrom
* @category Generic Helpers
* @summary Constructs a date using the reference date and the value
*
* @description
* The function constructs a new date using the constructor from the reference
* date and the given value. It helps to build generic functions that accept
* date extensions.
*
* It defaults to `Date` if the passed reference date is a number or a string.
*
* Starting from v3.7.0, it allows to construct a date using `[Symbol.for("constructDateFrom")]`
* enabling to transfer extra properties from the reference date to the new date.
* It's useful for extensions like [`TZDate`](https://github.com/date-fns/tz)
* that accept a time zone as a constructor argument.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
*
* @param date - The reference date to take constructor from
* @param value - The value to create the date
*
* @returns Date initialized using the given date and value
*
* @example
* import { constructFrom } from "./constructFrom/date-fns";
*
* // A function that clones a date preserving the original type
* function cloneDate<DateType extends Date>(date: DateType): DateType {
*   return constructFrom(
*     date, // Use constructor from the given date
*     date.getTime() // Use the date value to create a new date
*   );
* }
*/
function constructFrom(date, value) {
	if (typeof date === "function") return date(value);
	if (date && typeof date === "object" && constructFromSymbol in date) return date[constructFromSymbol](value);
	if (date instanceof Date) return new date.constructor(value);
	return new Date(value);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/toDate.js
/**
* @name toDate
* @category Common Helpers
* @summary Convert the given argument to an instance of Date.
*
* @description
* Convert the given argument to an instance of Date.
*
* If the argument is an instance of Date, the function returns its clone.
*
* If the argument is a number, it is treated as a timestamp.
*
* If the argument is none of the above, the function returns Invalid Date.
*
* Starting from v3.7.0, it clones a date using `[Symbol.for("constructDateFrom")]`
* enabling to transfer extra properties from the reference date to the new date.
* It's useful for extensions like [`TZDate`](https://github.com/date-fns/tz)
* that accept a time zone as a constructor argument.
*
* **Note**: *all* Date arguments passed to any *date-fns* function is processed by `toDate`.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param argument - The value to convert
*
* @returns The parsed date in the local time zone
*
* @example
* // Clone the date:
* const result = toDate(new Date(2014, 1, 11, 11, 30, 30))
* //=> Tue Feb 11 2014 11:30:30
*
* @example
* // Convert the timestamp to date:
* const result = toDate(1392098430000)
* //=> Tue Feb 11 2014 11:30:30
*/
function toDate$1(argument, context) {
	return constructFrom(context || argument, argument);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/addDays.js
/**
* The {@link addDays} function options.
*/
/**
* @name addDays
* @category Day Helpers
* @summary Add the specified number of days to the given date.
*
* @description
* Add the specified number of days to the given date.
*
* **You don't need date-fns\***:
*
* Temporal has a built-in `add` method on all its classes:
*
* - [`Temporal.Instant.prototype.add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Instant/add)
* - [`Temporal.PlainDate.prototype.add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDate/add)
* - [`Temporal.PlainDateTime.prototype.add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDateTime/add)
* - [`Temporal.PlainTime.prototype.add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainTime/add)
* - [`Temporal.PlainYearMonth.prototype.add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainYearMonth/add)
* - [`Temporal.ZonedDateTime.prototype.add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/add)
*
* \* **Not really**, see: https://date-fns.org/you-dont-need-date-fns
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The date to be changed
* @param amount - The amount of days to be added.
* @param options - An object with options
*
* @returns The new date with the days added
*
* @example
* // Add 10 days to 1 September 2014:
* const result = addDays(new Date(2014, 8, 1), 10)
* //=> Thu Sep 11 2014 00:00:00
*
* @example
* // Using Temporal:
* // Add 10 days to 1 September 2014:
* Temporal.PlainDate.from("2014-09-01").add({ days: 10 }).toString();
* //=> "2014-09-11"
*/
function addDays(date, amount, options) {
	const _date = toDate$1(date, options?.in);
	if (isNaN(amount)) return constructFrom(options?.in || date, NaN);
	if (!amount) return _date;
	_date.setDate(_date.getDate() + amount);
	return _date;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/addMonths.js
/**
* The {@link addMonths} function options.
*/
/**
* @name addMonths
* @category Month Helpers
* @summary Add the specified number of months to the given date.
*
* @description
* Add the specified number of months to the given date.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The date to be changed
* @param amount - The amount of months to be added.
* @param options - The options object
*
* @returns The new date with the months added
*
* @example
* // Add 5 months to 1 September 2014:
* const result = addMonths(new Date(2014, 8, 1), 5)
* //=> Sun Feb 01 2015 00:00:00
*
* // Add one month to 30 January 2023:
* const result = addMonths(new Date(2023, 0, 30), 1)
* //=> Tue Feb 28 2023 00:00:00
*/
function addMonths(date, amount, options) {
	const _date = toDate$1(date, options?.in);
	if (isNaN(amount)) return constructFrom(options?.in || date, NaN);
	if (!amount) return _date;
	const dayOfMonth = _date.getDate();
	const endOfDesiredMonth = constructFrom(options?.in || date, _date.getTime());
	endOfDesiredMonth.setMonth(_date.getMonth() + amount + 1, 0);
	if (dayOfMonth >= endOfDesiredMonth.getDate()) return endOfDesiredMonth;
	else {
		_date.setFullYear(endOfDesiredMonth.getFullYear(), endOfDesiredMonth.getMonth(), dayOfMonth);
		return _date;
	}
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/_lib/defaultOptions.js
var defaultOptions = {};
function getDefaultOptions() {
	return defaultOptions;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/startOfWeek.js
/**
* The {@link startOfWeek} function options.
*/
/**
* @name startOfWeek
* @category Week Helpers
* @summary Return the start of a week for the given date.
*
* @description
* Return the start of a week for the given date.
* The result will be in the local timezone.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The original date
* @param options - An object with options
*
* @returns The start of a week
*
* @example
* // The start of a week for 2 September 2014 11:55:00:
* const result = startOfWeek(new Date(2014, 8, 2, 11, 55, 0))
* //=> Sun Aug 31 2014 00:00:00
*
* @example
* // If the week starts on Monday, the start of the week for 2 September 2014 11:55:00:
* const result = startOfWeek(new Date(2014, 8, 2, 11, 55, 0), { weekStartsOn: 1 })
* //=> Mon Sep 01 2014 00:00:00
*/
function startOfWeek(date, options) {
	const defaultOptions = getDefaultOptions();
	const weekStartsOn = options?.weekStartsOn ?? options?.locale?.options?.weekStartsOn ?? defaultOptions.weekStartsOn ?? defaultOptions.locale?.options?.weekStartsOn ?? 0;
	const _date = toDate$1(date, options?.in);
	const day = _date.getDay();
	const diff = (day < weekStartsOn ? 7 : 0) + day - weekStartsOn;
	_date.setDate(_date.getDate() - diff);
	_date.setHours(0, 0, 0, 0);
	return _date;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/_lib/getTimezoneOffsetInMilliseconds.js
/**
* Google Chrome as of 67.0.3396.87 introduced timezones with offset that includes seconds.
* They usually appear for dates that denote time before the timezones were introduced
* (e.g. for 'Europe/Prague' timezone the offset is GMT+00:57:44 before 1 October 1891
* and GMT+01:00:00 after that date)
*
* Date#getTimezoneOffset returns the offset in minutes and would return 57 for the example above,
* which would lead to incorrect calculations.
*
* This function returns the timezone offset in milliseconds that takes seconds in account.
*/
function getTimezoneOffsetInMilliseconds$1(date) {
	const _date = toDate$1(date);
	const utcDate = new Date(Date.UTC(_date.getFullYear(), _date.getMonth(), _date.getDate(), _date.getHours(), _date.getMinutes(), _date.getSeconds(), _date.getMilliseconds()));
	utcDate.setUTCFullYear(_date.getFullYear());
	return +date - +utcDate;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/_lib/normalizeDates.js
function normalizeDates(context, ...dates) {
	const normalize = constructFrom.bind(null, context || dates.find((date) => typeof date === "object"));
	return dates.map(normalize);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/startOfDay.js
/**
* The {@link startOfDay} function options.
*/
/**
* @name startOfDay
* @category Day Helpers
* @summary Return the start of a day for the given date.
*
* @description
* Return the start of a day for the given date.
* The result will be in the local timezone.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The original date
* @param options - The options
*
* @returns The start of a day
*
* @example
* // The start of a day for 2 September 2014 11:55:00:
* const result = startOfDay(new Date(2014, 8, 2, 11, 55, 0))
* //=> Tue Sep 02 2014 00:00:00
*/
function startOfDay(date, options) {
	const _date = toDate$1(date, options?.in);
	_date.setHours(0, 0, 0, 0);
	return _date;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/differenceInCalendarDays.js
/**
* The {@link differenceInCalendarDays} function options.
*/
/**
* @name differenceInCalendarDays
* @category Day Helpers
* @summary Get the number of calendar days between the given dates.
*
* @description
* Get the number of calendar days between the given dates. This means that the times are removed
* from the dates and then the difference in days is calculated.
*
* @param laterDate - The later date
* @param earlierDate - The earlier date
* @param options - The options object
*
* @returns The number of calendar days
*
* @example
* // How many calendar days are between
* // 2 July 2011 23:00:00 and 2 July 2012 00:00:00?
* const result = differenceInCalendarDays(
*   new Date(2012, 6, 2, 0, 0),
*   new Date(2011, 6, 2, 23, 0)
* )
* //=> 366
* // How many calendar days are between
* // 2 July 2011 23:59:00 and 3 July 2011 00:01:00?
* const result = differenceInCalendarDays(
*   new Date(2011, 6, 3, 0, 1),
*   new Date(2011, 6, 2, 23, 59)
* )
* //=> 1
*/
function differenceInCalendarDays(laterDate, earlierDate, options) {
	const [laterDate_, earlierDate_] = normalizeDates(options?.in, laterDate, earlierDate);
	const laterStartOfDay = startOfDay(laterDate_);
	const earlierStartOfDay = startOfDay(earlierDate_);
	const laterTimestamp = +laterStartOfDay - getTimezoneOffsetInMilliseconds$1(laterStartOfDay);
	const earlierTimestamp = +earlierStartOfDay - getTimezoneOffsetInMilliseconds$1(earlierStartOfDay);
	return Math.round((laterTimestamp - earlierTimestamp) / millisecondsInDay);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/addMinutes.js
/**
* The {@link addMinutes} function options.
*/
/**
* @name addMinutes
* @category Minute Helpers
* @summary Add the specified number of minutes to the given date.
*
* @description
* Add the specified number of minutes to the given date.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The date to be changed
* @param amount - The amount of minutes to be added.
* @param options - An object with options
*
* @returns The new date with the minutes added
*
* @example
* // Add 30 minutes to 10 July 2014 12:00:00:
* const result = addMinutes(new Date(2014, 6, 10, 12, 0), 30)
* //=> Thu Jul 10 2014 12:30:00
*/
function addMinutes(date, amount, options) {
	const _date = toDate$1(date, options?.in);
	_date.setTime(_date.getTime() + amount * millisecondsInMinute);
	return _date;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/addWeeks.js
/**
* The {@link addWeeks} function options.
*/
/**
* @name addWeeks
* @category Week Helpers
* @summary Add the specified number of weeks to the given date.
*
* @description
* Add the specified number of weeks to the given date.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The date to be changed
* @param amount - The amount of weeks to be added.
* @param options - An object with options
*
* @returns The new date with the weeks added
*
* @example
* // Add 4 weeks to 1 September 2014:
* const result = addWeeks(new Date(2014, 8, 1), 4)
* //=> Mon Sep 29 2014 00:00:00
*/
function addWeeks(date, amount, options) {
	return addDays(date, amount * 7, options);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/isSameDay.js
/**
* The {@link isSameDay} function options.
*/
/**
* @name isSameDay
* @category Day Helpers
* @summary Are the given dates in the same day (and year and month)?
*
* @description
* Are the given dates in the same day (and year and month)?
*
* @param laterDate - The first date to check
* @param earlierDate - The second date to check
* @param options - An object with options
*
* @returns The dates are in the same day (and year and month)
*
* @example
* // Are 4 September 06:00:00 and 4 September 18:00:00 in the same day?
* const result = isSameDay(new Date(2014, 8, 4, 6, 0), new Date(2014, 8, 4, 18, 0))
* //=> true
*
* @example
* // Are 4 September and 4 October in the same day?
* const result = isSameDay(new Date(2014, 8, 4), new Date(2014, 9, 4))
* //=> false
*
* @example
* // Are 4 September, 2014 and 4 September, 2015 in the same day?
* const result = isSameDay(new Date(2014, 8, 4), new Date(2015, 8, 4))
* //=> false
*/
function isSameDay(laterDate, earlierDate, options) {
	const [dateLeft_, dateRight_] = normalizeDates(options?.in, laterDate, earlierDate);
	return +startOfDay(dateLeft_) === +startOfDay(dateRight_);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/isDate.js
/**
* @name isDate
* @category Common Helpers
* @summary Is the given value a date?
*
* @description
* Returns true if the given value is an instance of Date. The function works for dates transferred across iframes.
*
* @param value - The value to check
*
* @returns True if the given value is a date
*
* @example
* // For a valid date:
* const result = isDate(new Date())
* //=> true
*
* @example
* // For an invalid date:
* const result = isDate(new Date(NaN))
* //=> true
*
* @example
* // For some value:
* const result = isDate('2014-02-31')
* //=> false
*
* @example
* // For an object:
* const result = isDate({})
* //=> false
*/
function isDate(value) {
	return value instanceof Date || typeof value === "object" && Object.prototype.toString.call(value) === "[object Date]";
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/isValid.js
/**
* @name isValid
* @category Common Helpers
* @summary Is the given date valid?
*
* @description
* Returns false if argument is Invalid Date and true otherwise.
* Argument is converted to Date using `toDate`. See [toDate](https://date-fns.org/docs/toDate)
* Invalid Date is a Date, whose time value is NaN.
*
* Time value of Date: http://es5.github.io/#x15.9.1.1
*
* @param date - The date to check
*
* @returns The date is valid
*
* @example
* // For the valid date:
* const result = isValid(new Date(2014, 1, 31))
* //=> true
*
* @example
* // For the value, convertible into a date:
* const result = isValid(1393804800000)
* //=> true
*
* @example
* // For the invalid date:
* const result = isValid(new Date(''))
* //=> false
*/
function isValid(date) {
	return !(!isDate(date) && typeof date !== "number" || isNaN(+toDate$1(date)));
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/differenceInCalendarMonths.js
/**
* The {@link differenceInCalendarMonths} function options.
*/
/**
* @name differenceInCalendarMonths
* @category Month Helpers
* @summary Get the number of calendar months between the given dates.
*
* @description
* Get the number of calendar months between the given dates.
*
* @param laterDate - The later date
* @param earlierDate - The earlier date
* @param options - An object with options
*
* @returns The number of calendar months
*
* @example
* // How many calendar months are between 31 January 2014 and 1 September 2014?
* const result = differenceInCalendarMonths(
*   new Date(2014, 8, 1),
*   new Date(2014, 0, 31)
* )
* //=> 8
*/
function differenceInCalendarMonths(laterDate, earlierDate, options) {
	const [laterDate_, earlierDate_] = normalizeDates(options?.in, laterDate, earlierDate);
	const yearsDiff = laterDate_.getFullYear() - earlierDate_.getFullYear();
	const monthsDiff = laterDate_.getMonth() - earlierDate_.getMonth();
	return yearsDiff * 12 + monthsDiff;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/differenceInCalendarWeeks.js
/**
* The {@link differenceInCalendarWeeks} function options.
*/
/**
* @name differenceInCalendarWeeks
* @category Week Helpers
* @summary Get the number of calendar weeks between the given dates.
*
* @description
* Get the number of calendar weeks between the given dates.
*
* @param laterDate - The later date
* @param earlierDate - The earlier date
* @param options - An object with options.
*
* @returns The number of calendar weeks
*
* @example
* // How many calendar weeks are between 5 July 2014 and 20 July 2014?
* const result = differenceInCalendarWeeks(
*   new Date(2014, 6, 20),
*   new Date(2014, 6, 5)
* )
* //=> 3
*
* @example
* // If the week starts on Monday,
* // how many calendar weeks are between 5 July 2014 and 20 July 2014?
* const result = differenceInCalendarWeeks(
*   new Date(2014, 6, 20),
*   new Date(2014, 6, 5),
*   { weekStartsOn: 1 }
* )
* //=> 2
*/
function differenceInCalendarWeeks(laterDate, earlierDate, options) {
	const [laterDate_, earlierDate_] = normalizeDates(options?.in, laterDate, earlierDate);
	const laterStartOfWeek = startOfWeek(laterDate_, options);
	const earlierStartOfWeek = startOfWeek(earlierDate_, options);
	const laterTimestamp = +laterStartOfWeek - getTimezoneOffsetInMilliseconds$1(laterStartOfWeek);
	const earlierTimestamp = +earlierStartOfWeek - getTimezoneOffsetInMilliseconds$1(earlierStartOfWeek);
	return Math.round((laterTimestamp - earlierTimestamp) / millisecondsInWeek);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/endOfMonth.js
/**
* The {@link endOfMonth} function options.
*/
/**
* @name endOfMonth
* @category Month Helpers
* @summary Return the end of a month for the given date.
*
* @description
* Return the end of a month for the given date.
* The result will be in the local timezone.
*
* @typeParam DateType - The `Date` type, the function operates on. Gets inferred from passed arguments. Allows to use extensions like [`UTCDate`](https://github.com/date-fns/utc).
* @typeParam ResultDate - The result `Date` type, it is the type returned from the context function if it is passed, or inferred from the arguments.
*
* @param date - The original date
* @param options - An object with options
*
* @returns The end of a month
*
* @example
* // The end of a month for 2 September 2014 11:55:00:
* const result = endOfMonth(new Date(2014, 8, 2, 11, 55, 0))
* //=> Tue Sep 30 2014 23:59:59.999
*/
function endOfMonth(date, options) {
	const _date = toDate$1(date, options?.in);
	const month = _date.getMonth();
	_date.setFullYear(_date.getFullYear(), month + 1, 0);
	_date.setHours(23, 59, 59, 999);
	return _date;
}
//#endregion
//#region electron/main/backups/automaticBackupScheduler.ts
/**
* 自动备份调度器。
* 用户明确启用并配置频率与保留份数后，按最近一次自动备份时间决定是否生成新快照。
*/
var BACKUP_CHECK_INTERVAL_MS = 1800 * 1e3;
var AutomaticBackupScheduler = class {
	dataSafetyService;
	settingsService;
	logger;
	timer;
	constructor(dataSafetyService, settingsService, logger) {
		this.dataSafetyService = dataSafetyService;
		this.settingsService = settingsService;
		this.logger = logger;
	}
	start() {
		if (this.timer) return;
		this.runIfDue();
		this.timer = setInterval(() => this.runIfDue(), BACKUP_CHECK_INTERVAL_MS);
	}
	refresh() {
		this.runIfDue();
	}
	stop() {
		if (this.timer) clearInterval(this.timer);
		this.timer = void 0;
	}
	runIfDue() {
		const settings = this.settingsService.getApplicationSettings();
		const frequency = settings.automaticBackupFrequency;
		const retention = settings.automaticBackupRetention;
		if (!settings.automaticBackupEnabled || !frequency || !retention) return;
		const latestAt = this.dataSafetyService.getStatus().recentAutomaticBackupAt;
		if (latestAt && !this.isDue(new Date(latestAt), frequency)) return;
		try {
			this.dataSafetyService.createAutomaticBackup(retention);
		} catch (error) {
			this.logger.error("backup.automatic.failed", error, {
				frequency,
				retention
			});
		}
	}
	isDue(latestAt, frequency, now = /* @__PURE__ */ new Date()) {
		const nextAt = frequency === "daily" ? addDays(latestAt, 1) : frequency === "weekly" ? addWeeks(latestAt, 1) : addMonths(latestAt, 1);
		return now.getTime() >= nextAt.getTime();
	}
};
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/core.js
var _a$1;
function $constructor(name, initializer, params) {
	function init(inst, def) {
		if (!inst._zod) Object.defineProperty(inst, "_zod", {
			value: {
				def,
				constr: _,
				traits: /* @__PURE__ */ new Set()
			},
			enumerable: false
		});
		if (inst._zod.traits.has(name)) return;
		inst._zod.traits.add(name);
		initializer(inst, def);
		const proto = _.prototype;
		const keys = Object.keys(proto);
		for (let i = 0; i < keys.length; i++) {
			const k = keys[i];
			if (!(k in inst)) inst[k] = proto[k].bind(inst);
		}
	}
	const Parent = params?.Parent ?? Object;
	class Definition extends Parent {}
	Object.defineProperty(Definition, "name", { value: name });
	function _(def) {
		var _a;
		const inst = params?.Parent ? new Definition() : this;
		init(inst, def);
		(_a = inst._zod).deferred ?? (_a.deferred = []);
		for (const fn of inst._zod.deferred) fn();
		return inst;
	}
	Object.defineProperty(_, "init", { value: init });
	Object.defineProperty(_, Symbol.hasInstance, { value: (inst) => {
		if (params?.Parent && inst instanceof params.Parent) return true;
		return inst?._zod?.traits?.has(name);
	} });
	Object.defineProperty(_, "name", { value: name });
	return _;
}
var $ZodAsyncError = class extends Error {
	constructor() {
		super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
	}
};
var $ZodEncodeError = class extends Error {
	constructor(name) {
		super(`Encountered unidirectional transform during encode: ${name}`);
		this.name = "ZodEncodeError";
	}
};
(_a$1 = globalThis).__zod_globalConfig ?? (_a$1.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
	if (newConfig) Object.assign(globalConfig, newConfig);
	return globalConfig;
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
	const numericValues = Object.values(entries).filter((v) => typeof v === "number");
	return Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
}
function jsonStringifyReplacer(_, value) {
	if (typeof value === "bigint") return value.toString();
	return value;
}
function cached(getter) {
	return { get value() {
		{
			const value = getter();
			Object.defineProperty(this, "value", { value });
			return value;
		}
		throw new Error("cached value already set");
	} };
}
function nullish(input) {
	return input === null || input === void 0;
}
function cleanRegex(source) {
	const start = source.startsWith("^") ? 1 : 0;
	const end = source.endsWith("$") ? source.length - 1 : source.length;
	return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
	const ratio = val / step;
	const roundedRatio = Math.round(ratio);
	const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
	if (Math.abs(ratio - roundedRatio) < tolerance) return 0;
	return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__*/ Symbol("evaluating");
function defineLazy(object, key, getter) {
	let value = void 0;
	Object.defineProperty(object, key, {
		get() {
			if (value === EVALUATING) return;
			if (value === void 0) {
				value = EVALUATING;
				value = getter();
			}
			return value;
		},
		set(v) {
			Object.defineProperty(object, key, { value: v });
		},
		configurable: true
	});
}
function assignProp(target, prop, value) {
	Object.defineProperty(target, prop, {
		value,
		writable: true,
		enumerable: true,
		configurable: true
	});
}
function mergeDefs(...defs) {
	const mergedDescriptors = {};
	for (const def of defs) {
		const descriptors = Object.getOwnPropertyDescriptors(def);
		Object.assign(mergedDescriptors, descriptors);
	}
	return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
	return JSON.stringify(str);
}
function slugify(input) {
	return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
	return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__*/ cached(() => {
	if (globalConfig.jitless) return false;
	if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) return false;
	try {
		new Function("");
		return true;
	} catch (_) {
		return false;
	}
});
function isPlainObject(o) {
	if (isObject(o) === false) return false;
	const ctor = o.constructor;
	if (ctor === void 0) return true;
	if (typeof ctor !== "function") return true;
	const prot = ctor.prototype;
	if (isObject(prot) === false) return false;
	if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) return false;
	return true;
}
function shallowClone(o) {
	if (isPlainObject(o)) return { ...o };
	if (Array.isArray(o)) return [...o];
	if (o instanceof Map) return new Map(o);
	if (o instanceof Set) return new Set(o);
	return o;
}
var propertyKeyTypes = /* @__PURE__*/ new Set([
	"string",
	"number",
	"symbol"
]);
function escapeRegex(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
	const cl = new inst._zod.constr(def ?? inst._zod.def);
	if (!def || params?.parent) cl._zod.parent = inst;
	return cl;
}
function normalizeParams(_params) {
	const params = _params;
	if (!params) return {};
	if (typeof params === "string") return { error: () => params };
	if (params?.message !== void 0) {
		if (params?.error !== void 0) throw new Error("Cannot specify both `message` and `error` params");
		params.error = params.message;
	}
	delete params.message;
	if (typeof params.error === "string") return {
		...params,
		error: () => params.error
	};
	return params;
}
function optionalKeys(shape) {
	return Object.keys(shape).filter((k) => {
		return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
	});
}
var NUMBER_FORMAT_RANGES = {
	safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
	int32: [-2147483648, 2147483647],
	uint32: [0, 4294967295],
	float32: [-34028234663852886e22, 34028234663852886e22],
	float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
	const currDef = schema._zod.def;
	const checks = currDef.checks;
	if (checks && checks.length > 0) throw new Error(".pick() cannot be used on object schemas containing refinements");
	return clone(schema, mergeDefs(schema._zod.def, {
		get shape() {
			const newShape = {};
			for (const key in mask) {
				if (!(key in currDef.shape)) throw new Error(`Unrecognized key: "${key}"`);
				if (!mask[key]) continue;
				newShape[key] = currDef.shape[key];
			}
			assignProp(this, "shape", newShape);
			return newShape;
		},
		checks: []
	}));
}
function omit(schema, mask) {
	const currDef = schema._zod.def;
	const checks = currDef.checks;
	if (checks && checks.length > 0) throw new Error(".omit() cannot be used on object schemas containing refinements");
	return clone(schema, mergeDefs(schema._zod.def, {
		get shape() {
			const newShape = { ...schema._zod.def.shape };
			for (const key in mask) {
				if (!(key in currDef.shape)) throw new Error(`Unrecognized key: "${key}"`);
				if (!mask[key]) continue;
				delete newShape[key];
			}
			assignProp(this, "shape", newShape);
			return newShape;
		},
		checks: []
	}));
}
function extend(schema, shape) {
	if (!isPlainObject(shape)) throw new Error("Invalid input to extend: expected a plain object");
	const checks = schema._zod.def.checks;
	if (checks && checks.length > 0) {
		const existingShape = schema._zod.def.shape;
		for (const key in shape) if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
	}
	return clone(schema, mergeDefs(schema._zod.def, { get shape() {
		const _shape = {
			...schema._zod.def.shape,
			...shape
		};
		assignProp(this, "shape", _shape);
		return _shape;
	} }));
}
function safeExtend(schema, shape) {
	if (!isPlainObject(shape)) throw new Error("Invalid input to safeExtend: expected a plain object");
	return clone(schema, mergeDefs(schema._zod.def, { get shape() {
		const _shape = {
			...schema._zod.def.shape,
			...shape
		};
		assignProp(this, "shape", _shape);
		return _shape;
	} }));
}
function merge(a, b) {
	if (a._zod.def.checks?.length) throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
	return clone(a, mergeDefs(a._zod.def, {
		get shape() {
			const _shape = {
				...a._zod.def.shape,
				...b._zod.def.shape
			};
			assignProp(this, "shape", _shape);
			return _shape;
		},
		get catchall() {
			return b._zod.def.catchall;
		},
		checks: b._zod.def.checks ?? []
	}));
}
function partial(Class, schema, mask) {
	const checks = schema._zod.def.checks;
	if (checks && checks.length > 0) throw new Error(".partial() cannot be used on object schemas containing refinements");
	return clone(schema, mergeDefs(schema._zod.def, {
		get shape() {
			const oldShape = schema._zod.def.shape;
			const shape = { ...oldShape };
			if (mask) for (const key in mask) {
				if (!(key in oldShape)) throw new Error(`Unrecognized key: "${key}"`);
				if (!mask[key]) continue;
				shape[key] = Class ? new Class({
					type: "optional",
					innerType: oldShape[key]
				}) : oldShape[key];
			}
			else for (const key in oldShape) shape[key] = Class ? new Class({
				type: "optional",
				innerType: oldShape[key]
			}) : oldShape[key];
			assignProp(this, "shape", shape);
			return shape;
		},
		checks: []
	}));
}
function required(Class, schema, mask) {
	return clone(schema, mergeDefs(schema._zod.def, { get shape() {
		const oldShape = schema._zod.def.shape;
		const shape = { ...oldShape };
		if (mask) for (const key in mask) {
			if (!(key in shape)) throw new Error(`Unrecognized key: "${key}"`);
			if (!mask[key]) continue;
			shape[key] = new Class({
				type: "nonoptional",
				innerType: oldShape[key]
			});
		}
		else for (const key in oldShape) shape[key] = new Class({
			type: "nonoptional",
			innerType: oldShape[key]
		});
		assignProp(this, "shape", shape);
		return shape;
	} }));
}
function aborted(x, startIndex = 0) {
	if (x.aborted === true) return true;
	for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue !== true) return true;
	return false;
}
function explicitlyAborted(x, startIndex = 0) {
	if (x.aborted === true) return true;
	for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue === false) return true;
	return false;
}
function prefixIssues(path, issues) {
	return issues.map((iss) => {
		var _a;
		(_a = iss).path ?? (_a.path = []);
		iss.path.unshift(path);
		return iss;
	});
}
function unwrapMessage(message) {
	return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
	const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
	const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
	rest.path ?? (rest.path = []);
	rest.message = message;
	if (ctx?.reportInput) rest.input = _input;
	return rest;
}
function getLengthableOrigin(input) {
	if (Array.isArray(input)) return "array";
	if (typeof input === "string") return "string";
	return "unknown";
}
function issue(...args) {
	const [iss, input, inst] = args;
	if (typeof iss === "string") return {
		message: iss,
		code: "custom",
		input,
		inst
	};
	return { ...iss };
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/errors.js
var initializer$1 = (inst, def) => {
	inst.name = "$ZodError";
	Object.defineProperty(inst, "_zod", {
		value: inst._zod,
		enumerable: false
	});
	Object.defineProperty(inst, "issues", {
		value: def,
		enumerable: false
	});
	inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
	Object.defineProperty(inst, "toString", {
		value: () => inst.message,
		enumerable: false
	});
};
var $ZodError = $constructor("$ZodError", initializer$1);
var $ZodRealError = $constructor("$ZodError", initializer$1, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
	const fieldErrors = {};
	const formErrors = [];
	for (const sub of error.issues) if (sub.path.length > 0) {
		fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
		fieldErrors[sub.path[0]].push(mapper(sub));
	} else formErrors.push(mapper(sub));
	return {
		formErrors,
		fieldErrors
	};
}
function formatError(error, mapper = (issue) => issue.message) {
	const fieldErrors = { _errors: [] };
	const processError = (error, path = []) => {
		for (const issue of error.issues) if (issue.code === "invalid_union" && issue.errors.length) issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
		else if (issue.code === "invalid_key") processError({ issues: issue.issues }, [...path, ...issue.path]);
		else if (issue.code === "invalid_element") processError({ issues: issue.issues }, [...path, ...issue.path]);
		else {
			const fullpath = [...path, ...issue.path];
			if (fullpath.length === 0) fieldErrors._errors.push(mapper(issue));
			else {
				let curr = fieldErrors;
				let i = 0;
				while (i < fullpath.length) {
					const el = fullpath[i];
					if (!(i === fullpath.length - 1)) curr[el] = curr[el] || { _errors: [] };
					else {
						curr[el] = curr[el] || { _errors: [] };
						curr[el]._errors.push(mapper(issue));
					}
					curr = curr[el];
					i++;
				}
			}
		}
	};
	processError(error);
	return fieldErrors;
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
	const ctx = _ctx ? {
		..._ctx,
		async: false
	} : { async: false };
	const result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) throw new $ZodAsyncError();
	if (result.issues.length) {
		const e = new ((_params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
		captureStackTrace(e, _params?.callee);
		throw e;
	}
	return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
	const ctx = _ctx ? {
		..._ctx,
		async: true
	} : { async: true };
	let result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) result = await result;
	if (result.issues.length) {
		const e = new ((params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
		captureStackTrace(e, params?.callee);
		throw e;
	}
	return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		async: false
	} : { async: false };
	const result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) throw new $ZodAsyncError();
	return result.issues.length ? {
		success: false,
		error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
	} : {
		success: true,
		data: result.value
	};
};
var safeParse$1 = /* @__PURE__*/ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		async: true
	} : { async: true };
	let result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) result = await result;
	return result.issues.length ? {
		success: false,
		error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
	} : {
		success: true,
		data: result.value
	};
};
var safeParseAsync$1 = /* @__PURE__*/ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		direction: "backward"
	} : { direction: "backward" };
	return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
	return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		direction: "backward"
	} : { direction: "backward" };
	return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
	return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		direction: "backward"
	} : { direction: "backward" };
	return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
	return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		direction: "backward"
	} : { direction: "backward" };
	return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
	return _safeParseAsync(_Err)(schema, value, _ctx);
};
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/regexes.js
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link cuid2} instead.
* See https://github.com/paralleldrive/cuid.
*/
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
/** ISO 8601-1 duration regex. Does not support the 8601-2 extensions like negative durations or fractional/negative components. */
var duration$1 = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
/** A regex for any UUID-like identifier: 8-4-4-4-12 hex pattern */
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
/** Returns a regex for validating an RFC 9562/4122 UUID.
*
* @param version Optionally specify a version 1-8. If no version is specified, all versions are supported. */
var uuid = (version) => {
	if (!version) return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
	return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
/** Practical email validation */
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji$1 = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
	return new RegExp(_emoji$1, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date$1 = /*@__PURE__*/ new RegExp(`^${dateSource}$`);
function timeSource(args) {
	const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
	return typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function time$1(args) {
	return new RegExp(`^${timeSource(args)}$`);
}
function datetime$1(args) {
	const time = timeSource({ precision: args.precision });
	const opts = ["Z"];
	if (args.local) opts.push("");
	if (args.offset) opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
	const timeRegex = `${time}(?:${opts.join("|")})`;
	return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string$1 = (params) => {
	const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
	return new RegExp(`^${regex}$`);
};
var integer = /^-?\d+$/;
var number$1 = /^-?\d+(?:\.\d+)?$/;
var boolean$1 = /^(?:true|false)$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/checks.js
var $ZodCheck = /*@__PURE__*/ $constructor("$ZodCheck", (inst, def) => {
	var _a;
	inst._zod ?? (inst._zod = {});
	inst._zod.def = def;
	(_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
	number: "number",
	bigint: "bigint",
	object: "date"
};
var $ZodCheckLessThan = /*@__PURE__*/ $constructor("$ZodCheckLessThan", (inst, def) => {
	$ZodCheck.init(inst, def);
	const origin = numericOriginMap[typeof def.value];
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
		if (def.value < curr) if (def.inclusive) bag.maximum = def.value;
		else bag.exclusiveMaximum = def.value;
	});
	inst._zod.check = (payload) => {
		if (def.inclusive ? payload.value <= def.value : payload.value < def.value) return;
		payload.issues.push({
			origin,
			code: "too_big",
			maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
			input: payload.value,
			inclusive: def.inclusive,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckGreaterThan = /*@__PURE__*/ $constructor("$ZodCheckGreaterThan", (inst, def) => {
	$ZodCheck.init(inst, def);
	const origin = numericOriginMap[typeof def.value];
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
		if (def.value > curr) if (def.inclusive) bag.minimum = def.value;
		else bag.exclusiveMinimum = def.value;
	});
	inst._zod.check = (payload) => {
		if (def.inclusive ? payload.value >= def.value : payload.value > def.value) return;
		payload.issues.push({
			origin,
			code: "too_small",
			minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
			input: payload.value,
			inclusive: def.inclusive,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckMultipleOf = /*@__PURE__*/ $constructor("$ZodCheckMultipleOf", (inst, def) => {
	$ZodCheck.init(inst, def);
	inst._zod.onattach.push((inst) => {
		var _a;
		(_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
	});
	inst._zod.check = (payload) => {
		if (typeof payload.value !== typeof def.value) throw new Error("Cannot mix number and bigint in multiple_of check.");
		if (typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0) return;
		payload.issues.push({
			origin: typeof payload.value,
			code: "not_multiple_of",
			divisor: def.value,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckNumberFormat = /*@__PURE__*/ $constructor("$ZodCheckNumberFormat", (inst, def) => {
	$ZodCheck.init(inst, def);
	def.format = def.format || "float64";
	const isInt = def.format?.includes("int");
	const origin = isInt ? "int" : "number";
	const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		bag.format = def.format;
		bag.minimum = minimum;
		bag.maximum = maximum;
		if (isInt) bag.pattern = integer;
	});
	inst._zod.check = (payload) => {
		const input = payload.value;
		if (isInt) {
			if (!Number.isInteger(input)) {
				payload.issues.push({
					expected: origin,
					format: def.format,
					code: "invalid_type",
					continue: false,
					input,
					inst
				});
				return;
			}
			if (!Number.isSafeInteger(input)) {
				if (input > 0) payload.issues.push({
					input,
					code: "too_big",
					maximum: Number.MAX_SAFE_INTEGER,
					note: "Integers must be within the safe integer range.",
					inst,
					origin,
					inclusive: true,
					continue: !def.abort
				});
				else payload.issues.push({
					input,
					code: "too_small",
					minimum: Number.MIN_SAFE_INTEGER,
					note: "Integers must be within the safe integer range.",
					inst,
					origin,
					inclusive: true,
					continue: !def.abort
				});
				return;
			}
		}
		if (input < minimum) payload.issues.push({
			origin: "number",
			input,
			code: "too_small",
			minimum,
			inclusive: true,
			inst,
			continue: !def.abort
		});
		if (input > maximum) payload.issues.push({
			origin: "number",
			input,
			code: "too_big",
			maximum,
			inclusive: true,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckMaxLength = /*@__PURE__*/ $constructor("$ZodCheckMaxLength", (inst, def) => {
	var _a;
	$ZodCheck.init(inst, def);
	(_a = inst._zod.def).when ?? (_a.when = (payload) => {
		const val = payload.value;
		return !nullish(val) && val.length !== void 0;
	});
	inst._zod.onattach.push((inst) => {
		const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
		if (def.maximum < curr) inst._zod.bag.maximum = def.maximum;
	});
	inst._zod.check = (payload) => {
		const input = payload.value;
		if (input.length <= def.maximum) return;
		const origin = getLengthableOrigin(input);
		payload.issues.push({
			origin,
			code: "too_big",
			maximum: def.maximum,
			inclusive: true,
			input,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckMinLength = /*@__PURE__*/ $constructor("$ZodCheckMinLength", (inst, def) => {
	var _a;
	$ZodCheck.init(inst, def);
	(_a = inst._zod.def).when ?? (_a.when = (payload) => {
		const val = payload.value;
		return !nullish(val) && val.length !== void 0;
	});
	inst._zod.onattach.push((inst) => {
		const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
		if (def.minimum > curr) inst._zod.bag.minimum = def.minimum;
	});
	inst._zod.check = (payload) => {
		const input = payload.value;
		if (input.length >= def.minimum) return;
		const origin = getLengthableOrigin(input);
		payload.issues.push({
			origin,
			code: "too_small",
			minimum: def.minimum,
			inclusive: true,
			input,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckLengthEquals = /*@__PURE__*/ $constructor("$ZodCheckLengthEquals", (inst, def) => {
	var _a;
	$ZodCheck.init(inst, def);
	(_a = inst._zod.def).when ?? (_a.when = (payload) => {
		const val = payload.value;
		return !nullish(val) && val.length !== void 0;
	});
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		bag.minimum = def.length;
		bag.maximum = def.length;
		bag.length = def.length;
	});
	inst._zod.check = (payload) => {
		const input = payload.value;
		const length = input.length;
		if (length === def.length) return;
		const origin = getLengthableOrigin(input);
		const tooBig = length > def.length;
		payload.issues.push({
			origin,
			...tooBig ? {
				code: "too_big",
				maximum: def.length
			} : {
				code: "too_small",
				minimum: def.length
			},
			inclusive: true,
			exact: true,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckStringFormat = /*@__PURE__*/ $constructor("$ZodCheckStringFormat", (inst, def) => {
	var _a, _b;
	$ZodCheck.init(inst, def);
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		bag.format = def.format;
		if (def.pattern) {
			bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
			bag.patterns.add(def.pattern);
		}
	});
	if (def.pattern) (_a = inst._zod).check ?? (_a.check = (payload) => {
		def.pattern.lastIndex = 0;
		if (def.pattern.test(payload.value)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: def.format,
			input: payload.value,
			...def.pattern ? { pattern: def.pattern.toString() } : {},
			inst,
			continue: !def.abort
		});
	});
	else (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /*@__PURE__*/ $constructor("$ZodCheckRegex", (inst, def) => {
	$ZodCheckStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		def.pattern.lastIndex = 0;
		if (def.pattern.test(payload.value)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "regex",
			input: payload.value,
			pattern: def.pattern.toString(),
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckLowerCase = /*@__PURE__*/ $constructor("$ZodCheckLowerCase", (inst, def) => {
	def.pattern ?? (def.pattern = lowercase);
	$ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /*@__PURE__*/ $constructor("$ZodCheckUpperCase", (inst, def) => {
	def.pattern ?? (def.pattern = uppercase);
	$ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /*@__PURE__*/ $constructor("$ZodCheckIncludes", (inst, def) => {
	$ZodCheck.init(inst, def);
	const escapedRegex = escapeRegex(def.includes);
	const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
	def.pattern = pattern;
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
		bag.patterns.add(pattern);
	});
	inst._zod.check = (payload) => {
		if (payload.value.includes(def.includes, def.position)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "includes",
			includes: def.includes,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckStartsWith = /*@__PURE__*/ $constructor("$ZodCheckStartsWith", (inst, def) => {
	$ZodCheck.init(inst, def);
	const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
	def.pattern ?? (def.pattern = pattern);
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
		bag.patterns.add(pattern);
	});
	inst._zod.check = (payload) => {
		if (payload.value.startsWith(def.prefix)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "starts_with",
			prefix: def.prefix,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckEndsWith = /*@__PURE__*/ $constructor("$ZodCheckEndsWith", (inst, def) => {
	$ZodCheck.init(inst, def);
	const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
	def.pattern ?? (def.pattern = pattern);
	inst._zod.onattach.push((inst) => {
		const bag = inst._zod.bag;
		bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
		bag.patterns.add(pattern);
	});
	inst._zod.check = (payload) => {
		if (payload.value.endsWith(def.suffix)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "ends_with",
			suffix: def.suffix,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckOverwrite = /*@__PURE__*/ $constructor("$ZodCheckOverwrite", (inst, def) => {
	$ZodCheck.init(inst, def);
	inst._zod.check = (payload) => {
		payload.value = def.tx(payload.value);
	};
});
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/doc.js
var Doc = class {
	constructor(args = []) {
		this.content = [];
		this.indent = 0;
		if (this) this.args = args;
	}
	indented(fn) {
		this.indent += 1;
		fn(this);
		this.indent -= 1;
	}
	write(arg) {
		if (typeof arg === "function") {
			arg(this, { execution: "sync" });
			arg(this, { execution: "async" });
			return;
		}
		const lines = arg.split("\n").filter((x) => x);
		const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
		const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
		for (const line of dedented) this.content.push(line);
	}
	compile() {
		const F = Function;
		const args = this?.args;
		const lines = [...(this?.content ?? [``]).map((x) => `  ${x}`)];
		return new F(...args, lines.join("\n"));
	}
};
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/versions.js
var version = {
	major: 4,
	minor: 4,
	patch: 3
};
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/schemas.js
var $ZodType = /*@__PURE__*/ $constructor("$ZodType", (inst, def) => {
	var _a;
	inst ?? (inst = {});
	inst._zod.def = def;
	inst._zod.bag = inst._zod.bag || {};
	inst._zod.version = version;
	const checks = [...inst._zod.def.checks ?? []];
	if (inst._zod.traits.has("$ZodCheck")) checks.unshift(inst);
	for (const ch of checks) for (const fn of ch._zod.onattach) fn(inst);
	if (checks.length === 0) {
		(_a = inst._zod).deferred ?? (_a.deferred = []);
		inst._zod.deferred?.push(() => {
			inst._zod.run = inst._zod.parse;
		});
	} else {
		const runChecks = (payload, checks, ctx) => {
			let isAborted = aborted(payload);
			let asyncResult;
			for (const ch of checks) {
				if (ch._zod.def.when) {
					if (explicitlyAborted(payload)) continue;
					if (!ch._zod.def.when(payload)) continue;
				} else if (isAborted) continue;
				const currLen = payload.issues.length;
				const _ = ch._zod.check(payload);
				if (_ instanceof Promise && ctx?.async === false) throw new $ZodAsyncError();
				if (asyncResult || _ instanceof Promise) asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
					await _;
					if (payload.issues.length === currLen) return;
					if (!isAborted) isAborted = aborted(payload, currLen);
				});
				else {
					if (payload.issues.length === currLen) continue;
					if (!isAborted) isAborted = aborted(payload, currLen);
				}
			}
			if (asyncResult) return asyncResult.then(() => {
				return payload;
			});
			return payload;
		};
		const handleCanaryResult = (canary, payload, ctx) => {
			if (aborted(canary)) {
				canary.aborted = true;
				return canary;
			}
			const checkResult = runChecks(payload, checks, ctx);
			if (checkResult instanceof Promise) {
				if (ctx.async === false) throw new $ZodAsyncError();
				return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
			}
			return inst._zod.parse(checkResult, ctx);
		};
		inst._zod.run = (payload, ctx) => {
			if (ctx.skipChecks) return inst._zod.parse(payload, ctx);
			if (ctx.direction === "backward") {
				const canary = inst._zod.parse({
					value: payload.value,
					issues: []
				}, {
					...ctx,
					skipChecks: true
				});
				if (canary instanceof Promise) return canary.then((canary) => {
					return handleCanaryResult(canary, payload, ctx);
				});
				return handleCanaryResult(canary, payload, ctx);
			}
			const result = inst._zod.parse(payload, ctx);
			if (result instanceof Promise) {
				if (ctx.async === false) throw new $ZodAsyncError();
				return result.then((result) => runChecks(result, checks, ctx));
			}
			return runChecks(result, checks, ctx);
		};
	}
	defineLazy(inst, "~standard", () => ({
		validate: (value) => {
			try {
				const r = safeParse$1(inst, value);
				return r.success ? { value: r.data } : { issues: r.error?.issues };
			} catch (_) {
				return safeParseAsync$1(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
			}
		},
		vendor: "zod",
		version: 1
	}));
});
var $ZodString = /*@__PURE__*/ $constructor("$ZodString", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string$1(inst._zod.bag);
	inst._zod.parse = (payload, _) => {
		if (def.coerce) try {
			payload.value = String(payload.value);
		} catch (_) {}
		if (typeof payload.value === "string") return payload;
		payload.issues.push({
			expected: "string",
			code: "invalid_type",
			input: payload.value,
			inst
		});
		return payload;
	};
});
var $ZodStringFormat = /*@__PURE__*/ $constructor("$ZodStringFormat", (inst, def) => {
	$ZodCheckStringFormat.init(inst, def);
	$ZodString.init(inst, def);
});
var $ZodGUID = /*@__PURE__*/ $constructor("$ZodGUID", (inst, def) => {
	def.pattern ?? (def.pattern = guid);
	$ZodStringFormat.init(inst, def);
});
var $ZodUUID = /*@__PURE__*/ $constructor("$ZodUUID", (inst, def) => {
	if (def.version) {
		const v = {
			v1: 1,
			v2: 2,
			v3: 3,
			v4: 4,
			v5: 5,
			v6: 6,
			v7: 7,
			v8: 8
		}[def.version];
		if (v === void 0) throw new Error(`Invalid UUID version: "${def.version}"`);
		def.pattern ?? (def.pattern = uuid(v));
	} else def.pattern ?? (def.pattern = uuid());
	$ZodStringFormat.init(inst, def);
});
var $ZodEmail = /*@__PURE__*/ $constructor("$ZodEmail", (inst, def) => {
	def.pattern ?? (def.pattern = email);
	$ZodStringFormat.init(inst, def);
});
var $ZodURL = /*@__PURE__*/ $constructor("$ZodURL", (inst, def) => {
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		try {
			const trimmed = payload.value.trim();
			if (!def.normalize && def.protocol?.source === httpProtocol.source) {
				if (!/^https?:\/\//i.test(trimmed)) {
					payload.issues.push({
						code: "invalid_format",
						format: "url",
						note: "Invalid URL format",
						input: payload.value,
						inst,
						continue: !def.abort
					});
					return;
				}
			}
			const url = new URL(trimmed);
			if (def.hostname) {
				def.hostname.lastIndex = 0;
				if (!def.hostname.test(url.hostname)) payload.issues.push({
					code: "invalid_format",
					format: "url",
					note: "Invalid hostname",
					pattern: def.hostname.source,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			}
			if (def.protocol) {
				def.protocol.lastIndex = 0;
				if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) payload.issues.push({
					code: "invalid_format",
					format: "url",
					note: "Invalid protocol",
					pattern: def.protocol.source,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			}
			if (def.normalize) payload.value = url.href;
			else payload.value = trimmed;
			return;
		} catch (_) {
			payload.issues.push({
				code: "invalid_format",
				format: "url",
				input: payload.value,
				inst,
				continue: !def.abort
			});
		}
	};
});
var $ZodEmoji = /*@__PURE__*/ $constructor("$ZodEmoji", (inst, def) => {
	def.pattern ?? (def.pattern = emoji());
	$ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /*@__PURE__*/ $constructor("$ZodNanoID", (inst, def) => {
	def.pattern ?? (def.pattern = nanoid);
	$ZodStringFormat.init(inst, def);
});
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link $ZodCUID2} instead.
* See https://github.com/paralleldrive/cuid.
*/
var $ZodCUID = /*@__PURE__*/ $constructor("$ZodCUID", (inst, def) => {
	def.pattern ?? (def.pattern = cuid);
	$ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /*@__PURE__*/ $constructor("$ZodCUID2", (inst, def) => {
	def.pattern ?? (def.pattern = cuid2);
	$ZodStringFormat.init(inst, def);
});
var $ZodULID = /*@__PURE__*/ $constructor("$ZodULID", (inst, def) => {
	def.pattern ?? (def.pattern = ulid);
	$ZodStringFormat.init(inst, def);
});
var $ZodXID = /*@__PURE__*/ $constructor("$ZodXID", (inst, def) => {
	def.pattern ?? (def.pattern = xid);
	$ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /*@__PURE__*/ $constructor("$ZodKSUID", (inst, def) => {
	def.pattern ?? (def.pattern = ksuid);
	$ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /*@__PURE__*/ $constructor("$ZodISODateTime", (inst, def) => {
	def.pattern ?? (def.pattern = datetime$1(def));
	$ZodStringFormat.init(inst, def);
});
var $ZodISODate = /*@__PURE__*/ $constructor("$ZodISODate", (inst, def) => {
	def.pattern ?? (def.pattern = date$1);
	$ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /*@__PURE__*/ $constructor("$ZodISOTime", (inst, def) => {
	def.pattern ?? (def.pattern = time$1(def));
	$ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /*@__PURE__*/ $constructor("$ZodISODuration", (inst, def) => {
	def.pattern ?? (def.pattern = duration$1);
	$ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /*@__PURE__*/ $constructor("$ZodIPv4", (inst, def) => {
	def.pattern ?? (def.pattern = ipv4);
	$ZodStringFormat.init(inst, def);
	inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /*@__PURE__*/ $constructor("$ZodIPv6", (inst, def) => {
	def.pattern ?? (def.pattern = ipv6);
	$ZodStringFormat.init(inst, def);
	inst._zod.bag.format = `ipv6`;
	inst._zod.check = (payload) => {
		try {
			new URL(`http://[${payload.value}]`);
		} catch {
			payload.issues.push({
				code: "invalid_format",
				format: "ipv6",
				input: payload.value,
				inst,
				continue: !def.abort
			});
		}
	};
});
var $ZodCIDRv4 = /*@__PURE__*/ $constructor("$ZodCIDRv4", (inst, def) => {
	def.pattern ?? (def.pattern = cidrv4);
	$ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /*@__PURE__*/ $constructor("$ZodCIDRv6", (inst, def) => {
	def.pattern ?? (def.pattern = cidrv6);
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		const parts = payload.value.split("/");
		try {
			if (parts.length !== 2) throw new Error();
			const [address, prefix] = parts;
			if (!prefix) throw new Error();
			const prefixNum = Number(prefix);
			if (`${prefixNum}` !== prefix) throw new Error();
			if (prefixNum < 0 || prefixNum > 128) throw new Error();
			new URL(`http://[${address}]`);
		} catch {
			payload.issues.push({
				code: "invalid_format",
				format: "cidrv6",
				input: payload.value,
				inst,
				continue: !def.abort
			});
		}
	};
});
function isValidBase64(data) {
	if (data === "") return true;
	if (/\s/.test(data)) return false;
	if (data.length % 4 !== 0) return false;
	try {
		atob(data);
		return true;
	} catch {
		return false;
	}
}
var $ZodBase64 = /*@__PURE__*/ $constructor("$ZodBase64", (inst, def) => {
	def.pattern ?? (def.pattern = base64);
	$ZodStringFormat.init(inst, def);
	inst._zod.bag.contentEncoding = "base64";
	inst._zod.check = (payload) => {
		if (isValidBase64(payload.value)) return;
		payload.issues.push({
			code: "invalid_format",
			format: "base64",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
function isValidBase64URL(data) {
	if (!base64url.test(data)) return false;
	const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
	return isValidBase64(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
}
var $ZodBase64URL = /*@__PURE__*/ $constructor("$ZodBase64URL", (inst, def) => {
	def.pattern ?? (def.pattern = base64url);
	$ZodStringFormat.init(inst, def);
	inst._zod.bag.contentEncoding = "base64url";
	inst._zod.check = (payload) => {
		if (isValidBase64URL(payload.value)) return;
		payload.issues.push({
			code: "invalid_format",
			format: "base64url",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodE164 = /*@__PURE__*/ $constructor("$ZodE164", (inst, def) => {
	def.pattern ?? (def.pattern = e164);
	$ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
	try {
		const tokensParts = token.split(".");
		if (tokensParts.length !== 3) return false;
		const [header] = tokensParts;
		if (!header) return false;
		const parsedHeader = JSON.parse(atob(header));
		if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT") return false;
		if (!parsedHeader.alg) return false;
		if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm)) return false;
		return true;
	} catch {
		return false;
	}
}
var $ZodJWT = /*@__PURE__*/ $constructor("$ZodJWT", (inst, def) => {
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		if (isValidJWT(payload.value, def.alg)) return;
		payload.issues.push({
			code: "invalid_format",
			format: "jwt",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodNumber = /*@__PURE__*/ $constructor("$ZodNumber", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.pattern = inst._zod.bag.pattern ?? number$1;
	inst._zod.parse = (payload, _ctx) => {
		if (def.coerce) try {
			payload.value = Number(payload.value);
		} catch (_) {}
		const input = payload.value;
		if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) return payload;
		const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : void 0 : void 0;
		payload.issues.push({
			expected: "number",
			code: "invalid_type",
			input,
			inst,
			...received ? { received } : {}
		});
		return payload;
	};
});
var $ZodNumberFormat = /*@__PURE__*/ $constructor("$ZodNumberFormat", (inst, def) => {
	$ZodCheckNumberFormat.init(inst, def);
	$ZodNumber.init(inst, def);
});
var $ZodBoolean = /*@__PURE__*/ $constructor("$ZodBoolean", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.pattern = boolean$1;
	inst._zod.parse = (payload, _ctx) => {
		if (def.coerce) try {
			payload.value = Boolean(payload.value);
		} catch (_) {}
		const input = payload.value;
		if (typeof input === "boolean") return payload;
		payload.issues.push({
			expected: "boolean",
			code: "invalid_type",
			input,
			inst
		});
		return payload;
	};
});
var $ZodUnknown = /*@__PURE__*/ $constructor("$ZodUnknown", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload) => payload;
});
var $ZodNever = /*@__PURE__*/ $constructor("$ZodNever", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, _ctx) => {
		payload.issues.push({
			expected: "never",
			code: "invalid_type",
			input: payload.value,
			inst
		});
		return payload;
	};
});
function handleArrayResult(result, final, index) {
	if (result.issues.length) final.issues.push(...prefixIssues(index, result.issues));
	final.value[index] = result.value;
}
var $ZodArray = /*@__PURE__*/ $constructor("$ZodArray", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, ctx) => {
		const input = payload.value;
		if (!Array.isArray(input)) {
			payload.issues.push({
				expected: "array",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		payload.value = Array(input.length);
		const proms = [];
		for (let i = 0; i < input.length; i++) {
			const item = input[i];
			const result = def.element._zod.run({
				value: item,
				issues: []
			}, ctx);
			if (result instanceof Promise) proms.push(result.then((result) => handleArrayResult(result, payload, i)));
			else handleArrayResult(result, payload, i);
		}
		if (proms.length) return Promise.all(proms).then(() => payload);
		return payload;
	};
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
	const isPresent = key in input;
	if (result.issues.length) {
		if (isOptionalIn && isOptionalOut && !isPresent) return;
		final.issues.push(...prefixIssues(key, result.issues));
	}
	if (!isPresent && !isOptionalIn) {
		if (!result.issues.length) final.issues.push({
			code: "invalid_type",
			expected: "nonoptional",
			input: void 0,
			path: [key]
		});
		return;
	}
	if (result.value === void 0) {
		if (isPresent) final.value[key] = void 0;
	} else final.value[key] = result.value;
}
function normalizeDef(def) {
	const keys = Object.keys(def.shape);
	for (const k of keys) if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
	const okeys = optionalKeys(def.shape);
	return {
		...def,
		keys,
		keySet: new Set(keys),
		numKeys: keys.length,
		optionalKeys: new Set(okeys)
	};
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
	const unrecognized = [];
	const keySet = def.keySet;
	const _catchall = def.catchall._zod;
	const t = _catchall.def.type;
	const isOptionalIn = _catchall.optin === "optional";
	const isOptionalOut = _catchall.optout === "optional";
	for (const key in input) {
		if (key === "__proto__") continue;
		if (keySet.has(key)) continue;
		if (t === "never") {
			unrecognized.push(key);
			continue;
		}
		const r = _catchall.run({
			value: input[key],
			issues: []
		}, ctx);
		if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
		else handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
	}
	if (unrecognized.length) payload.issues.push({
		code: "unrecognized_keys",
		keys: unrecognized,
		input,
		inst
	});
	if (!proms.length) return payload;
	return Promise.all(proms).then(() => {
		return payload;
	});
}
var $ZodObject = /*@__PURE__*/ $constructor("$ZodObject", (inst, def) => {
	$ZodType.init(inst, def);
	if (!Object.getOwnPropertyDescriptor(def, "shape")?.get) {
		const sh = def.shape;
		Object.defineProperty(def, "shape", { get: () => {
			const newSh = { ...sh };
			Object.defineProperty(def, "shape", { value: newSh });
			return newSh;
		} });
	}
	const _normalized = cached(() => normalizeDef(def));
	defineLazy(inst._zod, "propValues", () => {
		const shape = def.shape;
		const propValues = {};
		for (const key in shape) {
			const field = shape[key]._zod;
			if (field.values) {
				propValues[key] ?? (propValues[key] = /* @__PURE__ */ new Set());
				for (const v of field.values) propValues[key].add(v);
			}
		}
		return propValues;
	});
	const isObject$2 = isObject;
	const catchall = def.catchall;
	let value;
	inst._zod.parse = (payload, ctx) => {
		value ?? (value = _normalized.value);
		const input = payload.value;
		if (!isObject$2(input)) {
			payload.issues.push({
				expected: "object",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		payload.value = {};
		const proms = [];
		const shape = value.shape;
		for (const key of value.keys) {
			const el = shape[key];
			const isOptionalIn = el._zod.optin === "optional";
			const isOptionalOut = el._zod.optout === "optional";
			const r = el._zod.run({
				value: input[key],
				issues: []
			}, ctx);
			if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
			else handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
		}
		if (!catchall) return proms.length ? Promise.all(proms).then(() => payload) : payload;
		return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
	};
});
var $ZodObjectJIT = /*@__PURE__*/ $constructor("$ZodObjectJIT", (inst, def) => {
	$ZodObject.init(inst, def);
	const superParse = inst._zod.parse;
	const _normalized = cached(() => normalizeDef(def));
	const generateFastpass = (shape) => {
		const doc = new Doc([
			"shape",
			"payload",
			"ctx"
		]);
		const normalized = _normalized.value;
		const parseStr = (key) => {
			const k = esc(key);
			return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
		};
		doc.write(`const input = payload.value;`);
		const ids = Object.create(null);
		let counter = 0;
		for (const key of normalized.keys) ids[key] = `key_${counter++}`;
		doc.write(`const newResult = {};`);
		for (const key of normalized.keys) {
			const id = ids[key];
			const k = esc(key);
			const schema = shape[key];
			const isOptionalIn = schema?._zod?.optin === "optional";
			const isOptionalOut = schema?._zod?.optout === "optional";
			doc.write(`const ${id} = ${parseStr(key)};`);
			if (isOptionalIn && isOptionalOut) doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
			else if (!isOptionalIn) doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
			else doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
		}
		doc.write(`payload.value = newResult;`);
		doc.write(`return payload;`);
		const fn = doc.compile();
		return (payload, ctx) => fn(shape, payload, ctx);
	};
	let fastpass;
	const isObject$1 = isObject;
	const jit = !globalConfig.jitless;
	const fastEnabled = jit && allowsEval.value;
	const catchall = def.catchall;
	let value;
	inst._zod.parse = (payload, ctx) => {
		value ?? (value = _normalized.value);
		const input = payload.value;
		if (!isObject$1(input)) {
			payload.issues.push({
				expected: "object",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
			if (!fastpass) fastpass = generateFastpass(def.shape);
			payload = fastpass(payload, ctx);
			if (!catchall) return payload;
			return handleCatchall([], input, payload, ctx, value, inst);
		}
		return superParse(payload, ctx);
	};
});
function handleUnionResults(results, final, inst, ctx) {
	for (const result of results) if (result.issues.length === 0) {
		final.value = result.value;
		return final;
	}
	const nonaborted = results.filter((r) => !aborted(r));
	if (nonaborted.length === 1) {
		final.value = nonaborted[0].value;
		return nonaborted[0];
	}
	final.issues.push({
		code: "invalid_union",
		input: final.value,
		inst,
		errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
	});
	return final;
}
var $ZodUnion = /*@__PURE__*/ $constructor("$ZodUnion", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : void 0);
	defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
	defineLazy(inst._zod, "values", () => {
		if (def.options.every((o) => o._zod.values)) return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
	});
	defineLazy(inst._zod, "pattern", () => {
		if (def.options.every((o) => o._zod.pattern)) {
			const patterns = def.options.map((o) => o._zod.pattern);
			return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
		}
	});
	const first = def.options.length === 1 ? def.options[0]._zod.run : null;
	inst._zod.parse = (payload, ctx) => {
		if (first) return first(payload, ctx);
		let async = false;
		const results = [];
		for (const option of def.options) {
			const result = option._zod.run({
				value: payload.value,
				issues: []
			}, ctx);
			if (result instanceof Promise) {
				results.push(result);
				async = true;
			} else {
				if (result.issues.length === 0) return result;
				results.push(result);
			}
		}
		if (!async) return handleUnionResults(results, payload, inst, ctx);
		return Promise.all(results).then((results) => {
			return handleUnionResults(results, payload, inst, ctx);
		});
	};
});
var $ZodIntersection = /*@__PURE__*/ $constructor("$ZodIntersection", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, ctx) => {
		const input = payload.value;
		const left = def.left._zod.run({
			value: input,
			issues: []
		}, ctx);
		const right = def.right._zod.run({
			value: input,
			issues: []
		}, ctx);
		if (left instanceof Promise || right instanceof Promise) return Promise.all([left, right]).then(([left, right]) => {
			return handleIntersectionResults(payload, left, right);
		});
		return handleIntersectionResults(payload, left, right);
	};
});
function mergeValues(a, b) {
	if (a === b) return {
		valid: true,
		data: a
	};
	if (a instanceof Date && b instanceof Date && +a === +b) return {
		valid: true,
		data: a
	};
	if (isPlainObject(a) && isPlainObject(b)) {
		const bKeys = Object.keys(b);
		const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
		const newObj = {
			...a,
			...b
		};
		for (const key of sharedKeys) {
			const sharedValue = mergeValues(a[key], b[key]);
			if (!sharedValue.valid) return {
				valid: false,
				mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
			};
			newObj[key] = sharedValue.data;
		}
		return {
			valid: true,
			data: newObj
		};
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return {
			valid: false,
			mergeErrorPath: []
		};
		const newArray = [];
		for (let index = 0; index < a.length; index++) {
			const itemA = a[index];
			const itemB = b[index];
			const sharedValue = mergeValues(itemA, itemB);
			if (!sharedValue.valid) return {
				valid: false,
				mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
			};
			newArray.push(sharedValue.data);
		}
		return {
			valid: true,
			data: newArray
		};
	}
	return {
		valid: false,
		mergeErrorPath: []
	};
}
function handleIntersectionResults(result, left, right) {
	const unrecKeys = /* @__PURE__ */ new Map();
	let unrecIssue;
	for (const iss of left.issues) if (iss.code === "unrecognized_keys") {
		unrecIssue ?? (unrecIssue = iss);
		for (const k of iss.keys) {
			if (!unrecKeys.has(k)) unrecKeys.set(k, {});
			unrecKeys.get(k).l = true;
		}
	} else result.issues.push(iss);
	for (const iss of right.issues) if (iss.code === "unrecognized_keys") for (const k of iss.keys) {
		if (!unrecKeys.has(k)) unrecKeys.set(k, {});
		unrecKeys.get(k).r = true;
	}
	else result.issues.push(iss);
	const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
	if (bothKeys.length && unrecIssue) result.issues.push({
		...unrecIssue,
		keys: bothKeys
	});
	if (aborted(result)) return result;
	const merged = mergeValues(left.value, right.value);
	if (!merged.valid) throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
	result.value = merged.data;
	return result;
}
var $ZodEnum = /*@__PURE__*/ $constructor("$ZodEnum", (inst, def) => {
	$ZodType.init(inst, def);
	const values = getEnumValues(def.entries);
	const valuesSet = new Set(values);
	inst._zod.values = valuesSet;
	inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
	inst._zod.parse = (payload, _ctx) => {
		const input = payload.value;
		if (valuesSet.has(input)) return payload;
		payload.issues.push({
			code: "invalid_value",
			values,
			input,
			inst
		});
		return payload;
	};
});
var $ZodLiteral = /*@__PURE__*/ $constructor("$ZodLiteral", (inst, def) => {
	$ZodType.init(inst, def);
	if (def.values.length === 0) throw new Error("Cannot create literal schema with no valid values");
	const values = new Set(def.values);
	inst._zod.values = values;
	inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$`);
	inst._zod.parse = (payload, _ctx) => {
		const input = payload.value;
		if (values.has(input)) return payload;
		payload.issues.push({
			code: "invalid_value",
			values: def.values,
			input,
			inst
		});
		return payload;
	};
});
var $ZodTransform = /*@__PURE__*/ $constructor("$ZodTransform", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "optional";
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
		const _out = def.transform(payload.value, payload);
		if (ctx.async) return (_out instanceof Promise ? _out : Promise.resolve(_out)).then((output) => {
			payload.value = output;
			payload.fallback = true;
			return payload;
		});
		if (_out instanceof Promise) throw new $ZodAsyncError();
		payload.value = _out;
		payload.fallback = true;
		return payload;
	};
});
function handleOptionalResult(result, input) {
	if (input === void 0 && (result.issues.length || result.fallback)) return {
		issues: [],
		value: void 0
	};
	return result;
}
var $ZodOptional = /*@__PURE__*/ $constructor("$ZodOptional", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "optional";
	inst._zod.optout = "optional";
	defineLazy(inst._zod, "values", () => {
		return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, void 0]) : void 0;
	});
	defineLazy(inst._zod, "pattern", () => {
		const pattern = def.innerType._zod.pattern;
		return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
	});
	inst._zod.parse = (payload, ctx) => {
		if (def.innerType._zod.optin === "optional") {
			const input = payload.value;
			const result = def.innerType._zod.run(payload, ctx);
			if (result instanceof Promise) return result.then((r) => handleOptionalResult(r, input));
			return handleOptionalResult(result, input);
		}
		if (payload.value === void 0) return payload;
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodExactOptional = /*@__PURE__*/ $constructor("$ZodExactOptional", (inst, def) => {
	$ZodOptional.init(inst, def);
	defineLazy(inst._zod, "values", () => def.innerType._zod.values);
	defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
	inst._zod.parse = (payload, ctx) => {
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodNullable = /*@__PURE__*/ $constructor("$ZodNullable", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
	defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
	defineLazy(inst._zod, "pattern", () => {
		const pattern = def.innerType._zod.pattern;
		return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
	});
	defineLazy(inst._zod, "values", () => {
		return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, null]) : void 0;
	});
	inst._zod.parse = (payload, ctx) => {
		if (payload.value === null) return payload;
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodDefault = /*@__PURE__*/ $constructor("$ZodDefault", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "optional";
	defineLazy(inst._zod, "values", () => def.innerType._zod.values);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		if (payload.value === void 0) {
			payload.value = def.defaultValue;
			/**
			* $ZodDefault returns the default value immediately in forward direction.
			* It doesn't pass the default value into the validator ("prefault"). There's no reason to pass the default value through validation. The validity of the default is enforced by TypeScript statically. Otherwise, it's the responsibility of the user to ensure the default is valid. In the case of pipes with divergent in/out types, you can specify the default on the `in` schema of your ZodPipe to set a "prefault" for the pipe.   */
			return payload;
		}
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then((result) => handleDefaultResult(result, def));
		return handleDefaultResult(result, def);
	};
});
function handleDefaultResult(payload, def) {
	if (payload.value === void 0) payload.value = def.defaultValue;
	return payload;
}
var $ZodPrefault = /*@__PURE__*/ $constructor("$ZodPrefault", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "optional";
	defineLazy(inst._zod, "values", () => def.innerType._zod.values);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		if (payload.value === void 0) payload.value = def.defaultValue;
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodNonOptional = /*@__PURE__*/ $constructor("$ZodNonOptional", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazy(inst._zod, "values", () => {
		const v = def.innerType._zod.values;
		return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
	});
	inst._zod.parse = (payload, ctx) => {
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then((result) => handleNonOptionalResult(result, inst));
		return handleNonOptionalResult(result, inst);
	};
});
function handleNonOptionalResult(payload, inst) {
	if (!payload.issues.length && payload.value === void 0) payload.issues.push({
		code: "invalid_type",
		expected: "nonoptional",
		input: payload.value,
		inst
	});
	return payload;
}
var $ZodCatch = /*@__PURE__*/ $constructor("$ZodCatch", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "optional";
	defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
	defineLazy(inst._zod, "values", () => def.innerType._zod.values);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then((result) => {
			payload.value = result.value;
			if (result.issues.length) {
				payload.value = def.catchValue({
					...payload,
					error: { issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config())) },
					input: payload.value
				});
				payload.issues = [];
				payload.fallback = true;
			}
			return payload;
		});
		payload.value = result.value;
		if (result.issues.length) {
			payload.value = def.catchValue({
				...payload,
				error: { issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config())) },
				input: payload.value
			});
			payload.issues = [];
			payload.fallback = true;
		}
		return payload;
	};
});
var $ZodPipe = /*@__PURE__*/ $constructor("$ZodPipe", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazy(inst._zod, "values", () => def.in._zod.values);
	defineLazy(inst._zod, "optin", () => def.in._zod.optin);
	defineLazy(inst._zod, "optout", () => def.out._zod.optout);
	defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") {
			const right = def.out._zod.run(payload, ctx);
			if (right instanceof Promise) return right.then((right) => handlePipeResult(right, def.in, ctx));
			return handlePipeResult(right, def.in, ctx);
		}
		const left = def.in._zod.run(payload, ctx);
		if (left instanceof Promise) return left.then((left) => handlePipeResult(left, def.out, ctx));
		return handlePipeResult(left, def.out, ctx);
	};
});
function handlePipeResult(left, next, ctx) {
	if (left.issues.length) {
		left.aborted = true;
		return left;
	}
	return next._zod.run({
		value: left.value,
		issues: left.issues,
		fallback: left.fallback
	}, ctx);
}
var $ZodReadonly = /*@__PURE__*/ $constructor("$ZodReadonly", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
	defineLazy(inst._zod, "values", () => def.innerType._zod.values);
	defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
	defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then(handleReadonlyResult);
		return handleReadonlyResult(result);
	};
});
function handleReadonlyResult(payload) {
	payload.value = Object.freeze(payload.value);
	return payload;
}
var $ZodCustom = /*@__PURE__*/ $constructor("$ZodCustom", (inst, def) => {
	$ZodCheck.init(inst, def);
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, _) => {
		return payload;
	};
	inst._zod.check = (payload) => {
		const input = payload.value;
		const r = def.fn(input);
		if (r instanceof Promise) return r.then((r) => handleRefineResult(r, payload, input, inst));
		handleRefineResult(r, payload, input, inst);
	};
});
function handleRefineResult(result, payload, input, inst) {
	if (!result) {
		const _iss = {
			code: "custom",
			input,
			inst,
			path: [...inst._zod.def.path ?? []],
			continue: !inst._zod.def.abort
		};
		if (inst._zod.def.params) _iss.params = inst._zod.def.params;
		payload.issues.push(issue(_iss));
	}
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/registries.js
var _a;
var $ZodRegistry = class {
	constructor() {
		this._map = /* @__PURE__ */ new WeakMap();
		this._idmap = /* @__PURE__ */ new Map();
	}
	add(schema, ..._meta) {
		const meta = _meta[0];
		this._map.set(schema, meta);
		if (meta && typeof meta === "object" && "id" in meta) this._idmap.set(meta.id, schema);
		return this;
	}
	clear() {
		this._map = /* @__PURE__ */ new WeakMap();
		this._idmap = /* @__PURE__ */ new Map();
		return this;
	}
	remove(schema) {
		const meta = this._map.get(schema);
		if (meta && typeof meta === "object" && "id" in meta) this._idmap.delete(meta.id);
		this._map.delete(schema);
		return this;
	}
	get(schema) {
		const p = schema._zod.parent;
		if (p) {
			const pm = { ...this.get(p) ?? {} };
			delete pm.id;
			const f = {
				...pm,
				...this._map.get(schema)
			};
			return Object.keys(f).length ? f : void 0;
		}
		return this._map.get(schema);
	}
	has(schema) {
		return this._map.has(schema);
	}
};
function registry() {
	return new $ZodRegistry();
}
(_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/api.js
// @__NO_SIDE_EFFECTS__
function _string(Class, params) {
	return new Class({
		type: "string",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _email(Class, params) {
	return new Class({
		type: "string",
		format: "email",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _guid(Class, params) {
	return new Class({
		type: "string",
		format: "guid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuid(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuidv4(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		version: "v4",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuidv6(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		version: "v6",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuidv7(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		version: "v7",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _url(Class, params) {
	return new Class({
		type: "string",
		format: "url",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _emoji(Class, params) {
	return new Class({
		type: "string",
		format: "emoji",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _nanoid(Class, params) {
	return new Class({
		type: "string",
		format: "nanoid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link _cuid2} instead.
* See https://github.com/paralleldrive/cuid.
*/
// @__NO_SIDE_EFFECTS__
function _cuid(Class, params) {
	return new Class({
		type: "string",
		format: "cuid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _cuid2(Class, params) {
	return new Class({
		type: "string",
		format: "cuid2",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ulid(Class, params) {
	return new Class({
		type: "string",
		format: "ulid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _xid(Class, params) {
	return new Class({
		type: "string",
		format: "xid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ksuid(Class, params) {
	return new Class({
		type: "string",
		format: "ksuid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ipv4(Class, params) {
	return new Class({
		type: "string",
		format: "ipv4",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ipv6(Class, params) {
	return new Class({
		type: "string",
		format: "ipv6",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _cidrv4(Class, params) {
	return new Class({
		type: "string",
		format: "cidrv4",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _cidrv6(Class, params) {
	return new Class({
		type: "string",
		format: "cidrv6",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _base64(Class, params) {
	return new Class({
		type: "string",
		format: "base64",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _base64url(Class, params) {
	return new Class({
		type: "string",
		format: "base64url",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _e164(Class, params) {
	return new Class({
		type: "string",
		format: "e164",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _jwt(Class, params) {
	return new Class({
		type: "string",
		format: "jwt",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoDateTime(Class, params) {
	return new Class({
		type: "string",
		format: "datetime",
		check: "string_format",
		offset: false,
		local: false,
		precision: null,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoDate(Class, params) {
	return new Class({
		type: "string",
		format: "date",
		check: "string_format",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoTime(Class, params) {
	return new Class({
		type: "string",
		format: "time",
		check: "string_format",
		precision: null,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoDuration(Class, params) {
	return new Class({
		type: "string",
		format: "duration",
		check: "string_format",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _number(Class, params) {
	return new Class({
		type: "number",
		checks: [],
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _int(Class, params) {
	return new Class({
		type: "number",
		check: "number_format",
		abort: false,
		format: "safeint",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _boolean(Class, params) {
	return new Class({
		type: "boolean",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _unknown(Class) {
	return new Class({ type: "unknown" });
}
// @__NO_SIDE_EFFECTS__
function _never(Class, params) {
	return new Class({
		type: "never",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _lt(value, params) {
	return new $ZodCheckLessThan({
		check: "less_than",
		...normalizeParams(params),
		value,
		inclusive: false
	});
}
// @__NO_SIDE_EFFECTS__
function _lte(value, params) {
	return new $ZodCheckLessThan({
		check: "less_than",
		...normalizeParams(params),
		value,
		inclusive: true
	});
}
// @__NO_SIDE_EFFECTS__
function _gt(value, params) {
	return new $ZodCheckGreaterThan({
		check: "greater_than",
		...normalizeParams(params),
		value,
		inclusive: false
	});
}
// @__NO_SIDE_EFFECTS__
function _gte(value, params) {
	return new $ZodCheckGreaterThan({
		check: "greater_than",
		...normalizeParams(params),
		value,
		inclusive: true
	});
}
// @__NO_SIDE_EFFECTS__
function _multipleOf(value, params) {
	return new $ZodCheckMultipleOf({
		check: "multiple_of",
		...normalizeParams(params),
		value
	});
}
// @__NO_SIDE_EFFECTS__
function _maxLength(maximum, params) {
	return new $ZodCheckMaxLength({
		check: "max_length",
		...normalizeParams(params),
		maximum
	});
}
// @__NO_SIDE_EFFECTS__
function _minLength(minimum, params) {
	return new $ZodCheckMinLength({
		check: "min_length",
		...normalizeParams(params),
		minimum
	});
}
// @__NO_SIDE_EFFECTS__
function _length(length, params) {
	return new $ZodCheckLengthEquals({
		check: "length_equals",
		...normalizeParams(params),
		length
	});
}
// @__NO_SIDE_EFFECTS__
function _regex(pattern, params) {
	return new $ZodCheckRegex({
		check: "string_format",
		format: "regex",
		...normalizeParams(params),
		pattern
	});
}
// @__NO_SIDE_EFFECTS__
function _lowercase(params) {
	return new $ZodCheckLowerCase({
		check: "string_format",
		format: "lowercase",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uppercase(params) {
	return new $ZodCheckUpperCase({
		check: "string_format",
		format: "uppercase",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _includes(includes, params) {
	return new $ZodCheckIncludes({
		check: "string_format",
		format: "includes",
		...normalizeParams(params),
		includes
	});
}
// @__NO_SIDE_EFFECTS__
function _startsWith(prefix, params) {
	return new $ZodCheckStartsWith({
		check: "string_format",
		format: "starts_with",
		...normalizeParams(params),
		prefix
	});
}
// @__NO_SIDE_EFFECTS__
function _endsWith(suffix, params) {
	return new $ZodCheckEndsWith({
		check: "string_format",
		format: "ends_with",
		...normalizeParams(params),
		suffix
	});
}
// @__NO_SIDE_EFFECTS__
function _overwrite(tx) {
	return new $ZodCheckOverwrite({
		check: "overwrite",
		tx
	});
}
// @__NO_SIDE_EFFECTS__
function _normalize(form) {
	return /* @__PURE__ */ _overwrite((input) => input.normalize(form));
}
// @__NO_SIDE_EFFECTS__
function _trim() {
	return /* @__PURE__ */ _overwrite((input) => input.trim());
}
// @__NO_SIDE_EFFECTS__
function _toLowerCase() {
	return /* @__PURE__ */ _overwrite((input) => input.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function _toUpperCase() {
	return /* @__PURE__ */ _overwrite((input) => input.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function _slugify() {
	return /* @__PURE__ */ _overwrite((input) => slugify(input));
}
// @__NO_SIDE_EFFECTS__
function _array(Class, element, params) {
	return new Class({
		type: "array",
		element,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _refine(Class, fn, _params) {
	return new Class({
		type: "custom",
		check: "custom",
		fn,
		...normalizeParams(_params)
	});
}
// @__NO_SIDE_EFFECTS__
function _superRefine(fn, params) {
	const ch = /* @__PURE__ */ _check((payload) => {
		payload.addIssue = (issue$2) => {
			if (typeof issue$2 === "string") payload.issues.push(issue(issue$2, payload.value, ch._zod.def));
			else {
				const _issue = issue$2;
				if (_issue.fatal) _issue.continue = false;
				_issue.code ?? (_issue.code = "custom");
				_issue.input ?? (_issue.input = payload.value);
				_issue.inst ?? (_issue.inst = ch);
				_issue.continue ?? (_issue.continue = !ch._zod.def.abort);
				payload.issues.push(issue(_issue));
			}
		};
		return fn(payload.value, payload);
	}, params);
	return ch;
}
// @__NO_SIDE_EFFECTS__
function _check(fn, params) {
	const ch = new $ZodCheck({
		check: "custom",
		...normalizeParams(params)
	});
	ch._zod.check = fn;
	return ch;
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
	let target = params?.target ?? "draft-2020-12";
	if (target === "draft-4") target = "draft-04";
	if (target === "draft-7") target = "draft-07";
	return {
		processors: params.processors ?? {},
		metadataRegistry: params?.metadata ?? globalRegistry,
		target,
		unrepresentable: params?.unrepresentable ?? "throw",
		override: params?.override ?? (() => {}),
		io: params?.io ?? "output",
		counter: 0,
		seen: /* @__PURE__ */ new Map(),
		cycles: params?.cycles ?? "ref",
		reused: params?.reused ?? "inline",
		external: params?.external ?? void 0
	};
}
function process$1(schema, ctx, _params = {
	path: [],
	schemaPath: []
}) {
	var _a;
	const def = schema._zod.def;
	const seen = ctx.seen.get(schema);
	if (seen) {
		seen.count++;
		if (_params.schemaPath.includes(schema)) seen.cycle = _params.path;
		return seen.schema;
	}
	const result = {
		schema: {},
		count: 1,
		cycle: void 0,
		path: _params.path
	};
	ctx.seen.set(schema, result);
	const overrideSchema = schema._zod.toJSONSchema?.();
	if (overrideSchema) result.schema = overrideSchema;
	else {
		const params = {
			..._params,
			schemaPath: [..._params.schemaPath, schema],
			path: _params.path
		};
		if (schema._zod.processJSONSchema) schema._zod.processJSONSchema(ctx, result.schema, params);
		else {
			const _json = result.schema;
			const processor = ctx.processors[def.type];
			if (!processor) throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
			processor(schema, ctx, _json, params);
		}
		const parent = schema._zod.parent;
		if (parent) {
			if (!result.ref) result.ref = parent;
			process$1(parent, ctx, params);
			ctx.seen.get(parent).isParent = true;
		}
	}
	const meta = ctx.metadataRegistry.get(schema);
	if (meta) Object.assign(result.schema, meta);
	if (ctx.io === "input" && isTransforming(schema)) {
		delete result.schema.examples;
		delete result.schema.default;
	}
	if (ctx.io === "input" && "_prefault" in result.schema) (_a = result.schema).default ?? (_a.default = result.schema._prefault);
	delete result.schema._prefault;
	return ctx.seen.get(schema).schema;
}
function extractDefs(ctx, schema) {
	const root = ctx.seen.get(schema);
	if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
	const idToSchema = /* @__PURE__ */ new Map();
	for (const entry of ctx.seen.entries()) {
		const id = ctx.metadataRegistry.get(entry[0])?.id;
		if (id) {
			const existing = idToSchema.get(id);
			if (existing && existing !== entry[0]) throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
			idToSchema.set(id, entry[0]);
		}
	}
	const makeURI = (entry) => {
		const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
		if (ctx.external) {
			const externalId = ctx.external.registry.get(entry[0])?.id;
			const uriGenerator = ctx.external.uri ?? ((id) => id);
			if (externalId) return { ref: uriGenerator(externalId) };
			const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
			entry[1].defId = id;
			return {
				defId: id,
				ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}`
			};
		}
		if (entry[1] === root) return { ref: "#" };
		const defUriPrefix = `#/${defsSegment}/`;
		const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
		return {
			defId,
			ref: defUriPrefix + defId
		};
	};
	const extractToDef = (entry) => {
		if (entry[1].schema.$ref) return;
		const seen = entry[1];
		const { ref, defId } = makeURI(entry);
		seen.def = { ...seen.schema };
		if (defId) seen.defId = defId;
		const schema = seen.schema;
		for (const key in schema) delete schema[key];
		schema.$ref = ref;
	};
	if (ctx.cycles === "throw") for (const entry of ctx.seen.entries()) {
		const seen = entry[1];
		if (seen.cycle) throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
	}
	for (const entry of ctx.seen.entries()) {
		const seen = entry[1];
		if (schema === entry[0]) {
			extractToDef(entry);
			continue;
		}
		if (ctx.external) {
			const ext = ctx.external.registry.get(entry[0])?.id;
			if (schema !== entry[0] && ext) {
				extractToDef(entry);
				continue;
			}
		}
		if (ctx.metadataRegistry.get(entry[0])?.id) {
			extractToDef(entry);
			continue;
		}
		if (seen.cycle) {
			extractToDef(entry);
			continue;
		}
		if (seen.count > 1) {
			if (ctx.reused === "ref") {
				extractToDef(entry);
				continue;
			}
		}
	}
}
function finalize(ctx, schema) {
	const root = ctx.seen.get(schema);
	if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
	const flattenRef = (zodSchema) => {
		const seen = ctx.seen.get(zodSchema);
		if (seen.ref === null) return;
		const schema = seen.def ?? seen.schema;
		const _cached = { ...schema };
		const ref = seen.ref;
		seen.ref = null;
		if (ref) {
			flattenRef(ref);
			const refSeen = ctx.seen.get(ref);
			const refSchema = refSeen.schema;
			if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
				schema.allOf = schema.allOf ?? [];
				schema.allOf.push(refSchema);
			} else Object.assign(schema, refSchema);
			Object.assign(schema, _cached);
			if (zodSchema._zod.parent === ref) for (const key in schema) {
				if (key === "$ref" || key === "allOf") continue;
				if (!(key in _cached)) delete schema[key];
			}
			if (refSchema.$ref && refSeen.def) for (const key in schema) {
				if (key === "$ref" || key === "allOf") continue;
				if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) delete schema[key];
			}
		}
		const parent = zodSchema._zod.parent;
		if (parent && parent !== ref) {
			flattenRef(parent);
			const parentSeen = ctx.seen.get(parent);
			if (parentSeen?.schema.$ref) {
				schema.$ref = parentSeen.schema.$ref;
				if (parentSeen.def) for (const key in schema) {
					if (key === "$ref" || key === "allOf") continue;
					if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) delete schema[key];
				}
			}
		}
		ctx.override({
			zodSchema,
			jsonSchema: schema,
			path: seen.path ?? []
		});
	};
	for (const entry of [...ctx.seen.entries()].reverse()) flattenRef(entry[0]);
	const result = {};
	if (ctx.target === "draft-2020-12") result.$schema = "https://json-schema.org/draft/2020-12/schema";
	else if (ctx.target === "draft-07") result.$schema = "http://json-schema.org/draft-07/schema#";
	else if (ctx.target === "draft-04") result.$schema = "http://json-schema.org/draft-04/schema#";
	else if (ctx.target === "openapi-3.0") {}
	if (ctx.external?.uri) {
		const id = ctx.external.registry.get(schema)?.id;
		if (!id) throw new Error("Schema is missing an `id` property");
		result.$id = ctx.external.uri(id);
	}
	Object.assign(result, root.def ?? root.schema);
	const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
	if (rootMetaId !== void 0 && result.id === rootMetaId) delete result.id;
	const defs = ctx.external?.defs ?? {};
	for (const entry of ctx.seen.entries()) {
		const seen = entry[1];
		if (seen.def && seen.defId) {
			if (seen.def.id === seen.defId) delete seen.def.id;
			defs[seen.defId] = seen.def;
		}
	}
	if (ctx.external) {} else if (Object.keys(defs).length > 0) if (ctx.target === "draft-2020-12") result.$defs = defs;
	else result.definitions = defs;
	try {
		const finalized = JSON.parse(JSON.stringify(result));
		Object.defineProperty(finalized, "~standard", {
			value: {
				...schema["~standard"],
				jsonSchema: {
					input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
					output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
				}
			},
			enumerable: false,
			writable: false
		});
		return finalized;
	} catch (_err) {
		throw new Error("Error converting schema to JSON.");
	}
}
function isTransforming(_schema, _ctx) {
	const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
	if (ctx.seen.has(_schema)) return false;
	ctx.seen.add(_schema);
	const def = _schema._zod.def;
	if (def.type === "transform") return true;
	if (def.type === "array") return isTransforming(def.element, ctx);
	if (def.type === "set") return isTransforming(def.valueType, ctx);
	if (def.type === "lazy") return isTransforming(def.getter(), ctx);
	if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") return isTransforming(def.innerType, ctx);
	if (def.type === "intersection") return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
	if (def.type === "record" || def.type === "map") return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
	if (def.type === "pipe") {
		if (_schema._zod.traits.has("$ZodCodec")) return true;
		return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
	}
	if (def.type === "object") {
		for (const key in def.shape) if (isTransforming(def.shape[key], ctx)) return true;
		return false;
	}
	if (def.type === "union") {
		for (const option of def.options) if (isTransforming(option, ctx)) return true;
		return false;
	}
	if (def.type === "tuple") {
		for (const item of def.items) if (isTransforming(item, ctx)) return true;
		if (def.rest && isTransforming(def.rest, ctx)) return true;
		return false;
	}
	return false;
}
/**
* Creates a toJSONSchema method for a schema instance.
* This encapsulates the logic of initializing context, processing, extracting defs, and finalizing.
*/
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
	const ctx = initializeContext({
		...params,
		processors
	});
	process$1(schema, ctx);
	extractDefs(ctx, schema);
	return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
	const { libraryOptions, target } = params ?? {};
	const ctx = initializeContext({
		...libraryOptions ?? {},
		target,
		io,
		processors
	});
	process$1(schema, ctx);
	extractDefs(ctx, schema);
	return finalize(ctx, schema);
};
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
	guid: "uuid",
	url: "uri",
	datetime: "date-time",
	json_string: "json-string",
	regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
	const json = _json;
	json.type = "string";
	const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
	if (typeof minimum === "number") json.minLength = minimum;
	if (typeof maximum === "number") json.maxLength = maximum;
	if (format) {
		json.format = formatMap[format] ?? format;
		if (json.format === "") delete json.format;
		if (format === "time") delete json.format;
	}
	if (contentEncoding) json.contentEncoding = contentEncoding;
	if (patterns && patterns.size > 0) {
		const regexes = [...patterns];
		if (regexes.length === 1) json.pattern = regexes[0].source;
		else if (regexes.length > 1) json.allOf = [...regexes.map((regex) => ({
			...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
			pattern: regex.source
		}))];
	}
};
var numberProcessor = (schema, ctx, _json, _params) => {
	const json = _json;
	const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
	if (typeof format === "string" && format.includes("int")) json.type = "integer";
	else json.type = "number";
	const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
	const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
	const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
	if (exMin) if (legacy) {
		json.minimum = exclusiveMinimum;
		json.exclusiveMinimum = true;
	} else json.exclusiveMinimum = exclusiveMinimum;
	else if (typeof minimum === "number") json.minimum = minimum;
	if (exMax) if (legacy) {
		json.maximum = exclusiveMaximum;
		json.exclusiveMaximum = true;
	} else json.exclusiveMaximum = exclusiveMaximum;
	else if (typeof maximum === "number") json.maximum = maximum;
	if (typeof multipleOf === "number") json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
	json.type = "boolean";
};
var neverProcessor = (_schema, _ctx, json, _params) => {
	json.not = {};
};
var enumProcessor = (schema, _ctx, json, _params) => {
	const def = schema._zod.def;
	const values = getEnumValues(def.entries);
	if (values.every((v) => typeof v === "number")) json.type = "number";
	if (values.every((v) => typeof v === "string")) json.type = "string";
	json.enum = values;
};
var literalProcessor = (schema, ctx, json, _params) => {
	const def = schema._zod.def;
	const vals = [];
	for (const val of def.values) if (val === void 0) {
		if (ctx.unrepresentable === "throw") throw new Error("Literal `undefined` cannot be represented in JSON Schema");
	} else if (typeof val === "bigint") if (ctx.unrepresentable === "throw") throw new Error("BigInt literals cannot be represented in JSON Schema");
	else vals.push(Number(val));
	else vals.push(val);
	if (vals.length === 0) {} else if (vals.length === 1) {
		const val = vals[0];
		json.type = val === null ? "null" : typeof val;
		if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") json.enum = [val];
		else json.const = val;
	} else {
		if (vals.every((v) => typeof v === "number")) json.type = "number";
		if (vals.every((v) => typeof v === "string")) json.type = "string";
		if (vals.every((v) => typeof v === "boolean")) json.type = "boolean";
		if (vals.every((v) => v === null)) json.type = "null";
		json.enum = vals;
	}
};
var customProcessor = (_schema, ctx, _json, _params) => {
	if (ctx.unrepresentable === "throw") throw new Error("Custom types cannot be represented in JSON Schema");
};
var transformProcessor = (_schema, ctx, _json, _params) => {
	if (ctx.unrepresentable === "throw") throw new Error("Transforms cannot be represented in JSON Schema");
};
var arrayProcessor = (schema, ctx, _json, params) => {
	const json = _json;
	const def = schema._zod.def;
	const { minimum, maximum } = schema._zod.bag;
	if (typeof minimum === "number") json.minItems = minimum;
	if (typeof maximum === "number") json.maxItems = maximum;
	json.type = "array";
	json.items = process$1(def.element, ctx, {
		...params,
		path: [...params.path, "items"]
	});
};
var objectProcessor = (schema, ctx, _json, params) => {
	const json = _json;
	const def = schema._zod.def;
	json.type = "object";
	json.properties = {};
	const shape = def.shape;
	for (const key in shape) json.properties[key] = process$1(shape[key], ctx, {
		...params,
		path: [
			...params.path,
			"properties",
			key
		]
	});
	const allKeys = new Set(Object.keys(shape));
	const requiredKeys = new Set([...allKeys].filter((key) => {
		const v = def.shape[key]._zod;
		if (ctx.io === "input") return v.optin === void 0;
		else return v.optout === void 0;
	}));
	if (requiredKeys.size > 0) json.required = Array.from(requiredKeys);
	if (def.catchall?._zod.def.type === "never") json.additionalProperties = false;
	else if (!def.catchall) {
		if (ctx.io === "output") json.additionalProperties = false;
	} else if (def.catchall) json.additionalProperties = process$1(def.catchall, ctx, {
		...params,
		path: [...params.path, "additionalProperties"]
	});
};
var unionProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	const isExclusive = def.inclusive === false;
	const options = def.options.map((x, i) => process$1(x, ctx, {
		...params,
		path: [
			...params.path,
			isExclusive ? "oneOf" : "anyOf",
			i
		]
	}));
	if (isExclusive) json.oneOf = options;
	else json.anyOf = options;
};
var intersectionProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	const a = process$1(def.left, ctx, {
		...params,
		path: [
			...params.path,
			"allOf",
			0
		]
	});
	const b = process$1(def.right, ctx, {
		...params,
		path: [
			...params.path,
			"allOf",
			1
		]
	});
	const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
	json.allOf = [...isSimpleIntersection(a) ? a.allOf : [a], ...isSimpleIntersection(b) ? b.allOf : [b]];
};
var nullableProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	const inner = process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	if (ctx.target === "openapi-3.0") {
		seen.ref = def.innerType;
		json.nullable = true;
	} else json.anyOf = [inner, { type: "null" }];
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
	const def = schema._zod.def;
	process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	if (ctx.io === "input") json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	let catchValue;
	try {
		catchValue = def.catchValue(void 0);
	} catch {
		throw new Error("Dynamic catch values are not supported in JSON Schema");
	}
	json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
	const def = schema._zod.def;
	const inIsTransform = def.in._zod.traits.has("$ZodTransform");
	const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
	process$1(innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
	const def = schema._zod.def;
	process$1(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
};
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /*@__PURE__*/ $constructor("ZodISODateTime", (inst, def) => {
	$ZodISODateTime.init(inst, def);
	ZodStringFormat.init(inst, def);
});
function datetime(params) {
	return /* @__PURE__ */ _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /*@__PURE__*/ $constructor("ZodISODate", (inst, def) => {
	$ZodISODate.init(inst, def);
	ZodStringFormat.init(inst, def);
});
function date(params) {
	return /* @__PURE__ */ _isoDate(ZodISODate, params);
}
var ZodISOTime = /*@__PURE__*/ $constructor("ZodISOTime", (inst, def) => {
	$ZodISOTime.init(inst, def);
	ZodStringFormat.init(inst, def);
});
function time(params) {
	return /* @__PURE__ */ _isoTime(ZodISOTime, params);
}
var ZodISODuration = /*@__PURE__*/ $constructor("ZodISODuration", (inst, def) => {
	$ZodISODuration.init(inst, def);
	ZodStringFormat.init(inst, def);
});
function duration(params) {
	return /* @__PURE__ */ _isoDuration(ZodISODuration, params);
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/errors.js
var initializer = (inst, issues) => {
	$ZodError.init(inst, issues);
	inst.name = "ZodError";
	Object.defineProperties(inst, {
		format: { value: (mapper) => formatError(inst, mapper) },
		flatten: { value: (mapper) => flattenError(inst, mapper) },
		addIssue: { value: (issue) => {
			inst.issues.push(issue);
			inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
		} },
		addIssues: { value: (issues) => {
			inst.issues.push(...issues);
			inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
		} },
		isEmpty: { get() {
			return inst.issues.length === 0;
		} }
	});
};
var ZodRealError = /*@__PURE__*/ $constructor("ZodError", initializer, { Parent: Error });
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/parse.js
var parse = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap();
function _installLazyMethods(inst, group, methods) {
	const proto = Object.getPrototypeOf(inst);
	let installed = _installedGroups.get(proto);
	if (!installed) {
		installed = /* @__PURE__ */ new Set();
		_installedGroups.set(proto, installed);
	}
	if (installed.has(group)) return;
	installed.add(group);
	for (const key in methods) {
		const fn = methods[key];
		Object.defineProperty(proto, key, {
			configurable: true,
			enumerable: false,
			get() {
				const bound = fn.bind(this);
				Object.defineProperty(this, key, {
					configurable: true,
					writable: true,
					enumerable: true,
					value: bound
				});
				return bound;
			},
			set(v) {
				Object.defineProperty(this, key, {
					configurable: true,
					writable: true,
					enumerable: true,
					value: v
				});
			}
		});
	}
}
var ZodType = /*@__PURE__*/ $constructor("ZodType", (inst, def) => {
	$ZodType.init(inst, def);
	Object.assign(inst["~standard"], { jsonSchema: {
		input: createStandardJSONSchemaMethod(inst, "input"),
		output: createStandardJSONSchemaMethod(inst, "output")
	} });
	inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
	inst.def = def;
	inst.type = def.type;
	Object.defineProperty(inst, "_def", { value: def });
	inst.parse = (data, params) => parse(inst, data, params, { callee: inst.parse });
	inst.safeParse = (data, params) => safeParse(inst, data, params);
	inst.parseAsync = async (data, params) => parseAsync(inst, data, params, { callee: inst.parseAsync });
	inst.safeParseAsync = async (data, params) => safeParseAsync(inst, data, params);
	inst.spa = inst.safeParseAsync;
	inst.encode = (data, params) => encode(inst, data, params);
	inst.decode = (data, params) => decode(inst, data, params);
	inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
	inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
	inst.safeEncode = (data, params) => safeEncode(inst, data, params);
	inst.safeDecode = (data, params) => safeDecode(inst, data, params);
	inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
	inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
	_installLazyMethods(inst, "ZodType", {
		check(...chks) {
			const def = this.def;
			return this.clone(mergeDefs(def, { checks: [...def.checks ?? [], ...chks.map((ch) => typeof ch === "function" ? { _zod: {
				check: ch,
				def: { check: "custom" },
				onattach: []
			} } : ch)] }), { parent: true });
		},
		with(...chks) {
			return this.check(...chks);
		},
		clone(def, params) {
			return clone(this, def, params);
		},
		brand() {
			return this;
		},
		register(reg, meta) {
			reg.add(this, meta);
			return this;
		},
		refine(check, params) {
			return this.check(refine(check, params));
		},
		superRefine(refinement, params) {
			return this.check(superRefine(refinement, params));
		},
		overwrite(fn) {
			return this.check(/* @__PURE__ */ _overwrite(fn));
		},
		optional() {
			return optional(this);
		},
		exactOptional() {
			return exactOptional(this);
		},
		nullable() {
			return nullable(this);
		},
		nullish() {
			return optional(nullable(this));
		},
		nonoptional(params) {
			return nonoptional(this, params);
		},
		array() {
			return array(this);
		},
		or(arg) {
			return union([this, arg]);
		},
		and(arg) {
			return intersection(this, arg);
		},
		transform(tx) {
			return pipe(this, transform(tx));
		},
		default(d) {
			return _default(this, d);
		},
		prefault(d) {
			return prefault(this, d);
		},
		catch(params) {
			return _catch(this, params);
		},
		pipe(target) {
			return pipe(this, target);
		},
		readonly() {
			return readonly(this);
		},
		describe(description) {
			const cl = this.clone();
			globalRegistry.add(cl, { description });
			return cl;
		},
		meta(...args) {
			if (args.length === 0) return globalRegistry.get(this);
			const cl = this.clone();
			globalRegistry.add(cl, args[0]);
			return cl;
		},
		isOptional() {
			return this.safeParse(void 0).success;
		},
		isNullable() {
			return this.safeParse(null).success;
		},
		apply(fn) {
			return fn(this);
		}
	});
	Object.defineProperty(inst, "description", {
		get() {
			return globalRegistry.get(inst)?.description;
		},
		configurable: true
	});
	return inst;
});
/** @internal */
var _ZodString = /*@__PURE__*/ $constructor("_ZodString", (inst, def) => {
	$ZodString.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
	const bag = inst._zod.bag;
	inst.format = bag.format ?? null;
	inst.minLength = bag.minimum ?? null;
	inst.maxLength = bag.maximum ?? null;
	_installLazyMethods(inst, "_ZodString", {
		regex(...args) {
			return this.check(/* @__PURE__ */ _regex(...args));
		},
		includes(...args) {
			return this.check(/* @__PURE__ */ _includes(...args));
		},
		startsWith(...args) {
			return this.check(/* @__PURE__ */ _startsWith(...args));
		},
		endsWith(...args) {
			return this.check(/* @__PURE__ */ _endsWith(...args));
		},
		min(...args) {
			return this.check(/* @__PURE__ */ _minLength(...args));
		},
		max(...args) {
			return this.check(/* @__PURE__ */ _maxLength(...args));
		},
		length(...args) {
			return this.check(/* @__PURE__ */ _length(...args));
		},
		nonempty(...args) {
			return this.check(/* @__PURE__ */ _minLength(1, ...args));
		},
		lowercase(params) {
			return this.check(/* @__PURE__ */ _lowercase(params));
		},
		uppercase(params) {
			return this.check(/* @__PURE__ */ _uppercase(params));
		},
		trim() {
			return this.check(/* @__PURE__ */ _trim());
		},
		normalize(...args) {
			return this.check(/* @__PURE__ */ _normalize(...args));
		},
		toLowerCase() {
			return this.check(/* @__PURE__ */ _toLowerCase());
		},
		toUpperCase() {
			return this.check(/* @__PURE__ */ _toUpperCase());
		},
		slugify() {
			return this.check(/* @__PURE__ */ _slugify());
		}
	});
});
var ZodString = /*@__PURE__*/ $constructor("ZodString", (inst, def) => {
	$ZodString.init(inst, def);
	_ZodString.init(inst, def);
	inst.email = (params) => inst.check(/* @__PURE__ */ _email(ZodEmail, params));
	inst.url = (params) => inst.check(/* @__PURE__ */ _url(ZodURL, params));
	inst.jwt = (params) => inst.check(/* @__PURE__ */ _jwt(ZodJWT, params));
	inst.emoji = (params) => inst.check(/* @__PURE__ */ _emoji(ZodEmoji, params));
	inst.guid = (params) => inst.check(/* @__PURE__ */ _guid(ZodGUID, params));
	inst.uuid = (params) => inst.check(/* @__PURE__ */ _uuid(ZodUUID, params));
	inst.uuidv4 = (params) => inst.check(/* @__PURE__ */ _uuidv4(ZodUUID, params));
	inst.uuidv6 = (params) => inst.check(/* @__PURE__ */ _uuidv6(ZodUUID, params));
	inst.uuidv7 = (params) => inst.check(/* @__PURE__ */ _uuidv7(ZodUUID, params));
	inst.nanoid = (params) => inst.check(/* @__PURE__ */ _nanoid(ZodNanoID, params));
	inst.guid = (params) => inst.check(/* @__PURE__ */ _guid(ZodGUID, params));
	inst.cuid = (params) => inst.check(/* @__PURE__ */ _cuid(ZodCUID, params));
	inst.cuid2 = (params) => inst.check(/* @__PURE__ */ _cuid2(ZodCUID2, params));
	inst.ulid = (params) => inst.check(/* @__PURE__ */ _ulid(ZodULID, params));
	inst.base64 = (params) => inst.check(/* @__PURE__ */ _base64(ZodBase64, params));
	inst.base64url = (params) => inst.check(/* @__PURE__ */ _base64url(ZodBase64URL, params));
	inst.xid = (params) => inst.check(/* @__PURE__ */ _xid(ZodXID, params));
	inst.ksuid = (params) => inst.check(/* @__PURE__ */ _ksuid(ZodKSUID, params));
	inst.ipv4 = (params) => inst.check(/* @__PURE__ */ _ipv4(ZodIPv4, params));
	inst.ipv6 = (params) => inst.check(/* @__PURE__ */ _ipv6(ZodIPv6, params));
	inst.cidrv4 = (params) => inst.check(/* @__PURE__ */ _cidrv4(ZodCIDRv4, params));
	inst.cidrv6 = (params) => inst.check(/* @__PURE__ */ _cidrv6(ZodCIDRv6, params));
	inst.e164 = (params) => inst.check(/* @__PURE__ */ _e164(ZodE164, params));
	inst.datetime = (params) => inst.check(datetime(params));
	inst.date = (params) => inst.check(date(params));
	inst.time = (params) => inst.check(time(params));
	inst.duration = (params) => inst.check(duration(params));
});
function string(params) {
	return /* @__PURE__ */ _string(ZodString, params);
}
var ZodStringFormat = /*@__PURE__*/ $constructor("ZodStringFormat", (inst, def) => {
	$ZodStringFormat.init(inst, def);
	_ZodString.init(inst, def);
});
var ZodEmail = /*@__PURE__*/ $constructor("ZodEmail", (inst, def) => {
	$ZodEmail.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodGUID = /*@__PURE__*/ $constructor("ZodGUID", (inst, def) => {
	$ZodGUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodUUID = /*@__PURE__*/ $constructor("ZodUUID", (inst, def) => {
	$ZodUUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodURL = /*@__PURE__*/ $constructor("ZodURL", (inst, def) => {
	$ZodURL.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodEmoji = /*@__PURE__*/ $constructor("ZodEmoji", (inst, def) => {
	$ZodEmoji.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodNanoID = /*@__PURE__*/ $constructor("ZodNanoID", (inst, def) => {
	$ZodNanoID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link ZodCUID2} instead.
* See https://github.com/paralleldrive/cuid.
*/
var ZodCUID = /*@__PURE__*/ $constructor("ZodCUID", (inst, def) => {
	$ZodCUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /*@__PURE__*/ $constructor("ZodCUID2", (inst, def) => {
	$ZodCUID2.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodULID = /*@__PURE__*/ $constructor("ZodULID", (inst, def) => {
	$ZodULID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodXID = /*@__PURE__*/ $constructor("ZodXID", (inst, def) => {
	$ZodXID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodKSUID = /*@__PURE__*/ $constructor("ZodKSUID", (inst, def) => {
	$ZodKSUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /*@__PURE__*/ $constructor("ZodIPv4", (inst, def) => {
	$ZodIPv4.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /*@__PURE__*/ $constructor("ZodIPv6", (inst, def) => {
	$ZodIPv6.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /*@__PURE__*/ $constructor("ZodCIDRv4", (inst, def) => {
	$ZodCIDRv4.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /*@__PURE__*/ $constructor("ZodCIDRv6", (inst, def) => {
	$ZodCIDRv6.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodBase64 = /*@__PURE__*/ $constructor("ZodBase64", (inst, def) => {
	$ZodBase64.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /*@__PURE__*/ $constructor("ZodBase64URL", (inst, def) => {
	$ZodBase64URL.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodE164 = /*@__PURE__*/ $constructor("ZodE164", (inst, def) => {
	$ZodE164.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodJWT = /*@__PURE__*/ $constructor("ZodJWT", (inst, def) => {
	$ZodJWT.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodNumber = /*@__PURE__*/ $constructor("ZodNumber", (inst, def) => {
	$ZodNumber.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
	_installLazyMethods(inst, "ZodNumber", {
		gt(value, params) {
			return this.check(/* @__PURE__ */ _gt(value, params));
		},
		gte(value, params) {
			return this.check(/* @__PURE__ */ _gte(value, params));
		},
		min(value, params) {
			return this.check(/* @__PURE__ */ _gte(value, params));
		},
		lt(value, params) {
			return this.check(/* @__PURE__ */ _lt(value, params));
		},
		lte(value, params) {
			return this.check(/* @__PURE__ */ _lte(value, params));
		},
		max(value, params) {
			return this.check(/* @__PURE__ */ _lte(value, params));
		},
		int(params) {
			return this.check(int(params));
		},
		safe(params) {
			return this.check(int(params));
		},
		positive(params) {
			return this.check(/* @__PURE__ */ _gt(0, params));
		},
		nonnegative(params) {
			return this.check(/* @__PURE__ */ _gte(0, params));
		},
		negative(params) {
			return this.check(/* @__PURE__ */ _lt(0, params));
		},
		nonpositive(params) {
			return this.check(/* @__PURE__ */ _lte(0, params));
		},
		multipleOf(value, params) {
			return this.check(/* @__PURE__ */ _multipleOf(value, params));
		},
		step(value, params) {
			return this.check(/* @__PURE__ */ _multipleOf(value, params));
		},
		finite() {
			return this;
		}
	});
	const bag = inst._zod.bag;
	inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
	inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
	inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? .5);
	inst.isFinite = true;
	inst.format = bag.format ?? null;
});
function number(params) {
	return /* @__PURE__ */ _number(ZodNumber, params);
}
var ZodNumberFormat = /*@__PURE__*/ $constructor("ZodNumberFormat", (inst, def) => {
	$ZodNumberFormat.init(inst, def);
	ZodNumber.init(inst, def);
});
function int(params) {
	return /* @__PURE__ */ _int(ZodNumberFormat, params);
}
var ZodBoolean = /*@__PURE__*/ $constructor("ZodBoolean", (inst, def) => {
	$ZodBoolean.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean(params) {
	return /* @__PURE__ */ _boolean(ZodBoolean, params);
}
var ZodUnknown = /*@__PURE__*/ $constructor("ZodUnknown", (inst, def) => {
	$ZodUnknown.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => void 0;
});
function unknown() {
	return /* @__PURE__ */ _unknown(ZodUnknown);
}
var ZodNever = /*@__PURE__*/ $constructor("ZodNever", (inst, def) => {
	$ZodNever.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
	return /* @__PURE__ */ _never(ZodNever, params);
}
var ZodArray = /*@__PURE__*/ $constructor("ZodArray", (inst, def) => {
	$ZodArray.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
	inst.element = def.element;
	_installLazyMethods(inst, "ZodArray", {
		min(n, params) {
			return this.check(/* @__PURE__ */ _minLength(n, params));
		},
		nonempty(params) {
			return this.check(/* @__PURE__ */ _minLength(1, params));
		},
		max(n, params) {
			return this.check(/* @__PURE__ */ _maxLength(n, params));
		},
		length(n, params) {
			return this.check(/* @__PURE__ */ _length(n, params));
		},
		unwrap() {
			return this.element;
		}
	});
});
function array(element, params) {
	return /* @__PURE__ */ _array(ZodArray, element, params);
}
var ZodObject = /*@__PURE__*/ $constructor("ZodObject", (inst, def) => {
	$ZodObjectJIT.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
	defineLazy(inst, "shape", () => {
		return def.shape;
	});
	_installLazyMethods(inst, "ZodObject", {
		keyof() {
			return _enum(Object.keys(this._zod.def.shape));
		},
		catchall(catchall) {
			return this.clone({
				...this._zod.def,
				catchall
			});
		},
		passthrough() {
			return this.clone({
				...this._zod.def,
				catchall: unknown()
			});
		},
		loose() {
			return this.clone({
				...this._zod.def,
				catchall: unknown()
			});
		},
		strict() {
			return this.clone({
				...this._zod.def,
				catchall: never()
			});
		},
		strip() {
			return this.clone({
				...this._zod.def,
				catchall: void 0
			});
		},
		extend(incoming) {
			return extend(this, incoming);
		},
		safeExtend(incoming) {
			return safeExtend(this, incoming);
		},
		merge(other) {
			return merge(this, other);
		},
		pick(mask) {
			return pick(this, mask);
		},
		omit(mask) {
			return omit(this, mask);
		},
		partial(...args) {
			return partial(ZodOptional, this, args[0]);
		},
		required(...args) {
			return required(ZodNonOptional, this, args[0]);
		}
	});
});
function object(shape, params) {
	return new ZodObject({
		type: "object",
		shape: shape ?? {},
		...normalizeParams(params)
	});
}
var ZodUnion = /*@__PURE__*/ $constructor("ZodUnion", (inst, def) => {
	$ZodUnion.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
	inst.options = def.options;
});
function union(options, params) {
	return new ZodUnion({
		type: "union",
		options,
		...normalizeParams(params)
	});
}
var ZodIntersection = /*@__PURE__*/ $constructor("ZodIntersection", (inst, def) => {
	$ZodIntersection.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
	return new ZodIntersection({
		type: "intersection",
		left,
		right
	});
}
var ZodEnum = /*@__PURE__*/ $constructor("ZodEnum", (inst, def) => {
	$ZodEnum.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
	inst.enum = def.entries;
	inst.options = Object.values(def.entries);
	const keys = new Set(Object.keys(def.entries));
	inst.extract = (values, params) => {
		const newEntries = {};
		for (const value of values) if (keys.has(value)) newEntries[value] = def.entries[value];
		else throw new Error(`Key ${value} not found in enum`);
		return new ZodEnum({
			...def,
			checks: [],
			...normalizeParams(params),
			entries: newEntries
		});
	};
	inst.exclude = (values, params) => {
		const newEntries = { ...def.entries };
		for (const value of values) if (keys.has(value)) delete newEntries[value];
		else throw new Error(`Key ${value} not found in enum`);
		return new ZodEnum({
			...def,
			checks: [],
			...normalizeParams(params),
			entries: newEntries
		});
	};
});
function _enum(values, params) {
	return new ZodEnum({
		type: "enum",
		entries: Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values,
		...normalizeParams(params)
	});
}
var ZodLiteral = /*@__PURE__*/ $constructor("ZodLiteral", (inst, def) => {
	$ZodLiteral.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
	inst.values = new Set(def.values);
	Object.defineProperty(inst, "value", { get() {
		if (def.values.length > 1) throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
		return def.values[0];
	} });
});
function literal(value, params) {
	return new ZodLiteral({
		type: "literal",
		values: Array.isArray(value) ? value : [value],
		...normalizeParams(params)
	});
}
var ZodTransform = /*@__PURE__*/ $constructor("ZodTransform", (inst, def) => {
	$ZodTransform.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
	inst._zod.parse = (payload, _ctx) => {
		if (_ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
		payload.addIssue = (issue$1) => {
			if (typeof issue$1 === "string") payload.issues.push(issue(issue$1, payload.value, def));
			else {
				const _issue = issue$1;
				if (_issue.fatal) _issue.continue = false;
				_issue.code ?? (_issue.code = "custom");
				_issue.input ?? (_issue.input = payload.value);
				_issue.inst ?? (_issue.inst = inst);
				payload.issues.push(issue(_issue));
			}
		};
		const output = def.transform(payload.value, payload);
		if (output instanceof Promise) return output.then((output) => {
			payload.value = output;
			payload.fallback = true;
			return payload;
		});
		payload.value = output;
		payload.fallback = true;
		return payload;
	};
});
function transform(fn) {
	return new ZodTransform({
		type: "transform",
		transform: fn
	});
}
var ZodOptional = /*@__PURE__*/ $constructor("ZodOptional", (inst, def) => {
	$ZodOptional.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
	return new ZodOptional({
		type: "optional",
		innerType
	});
}
var ZodExactOptional = /*@__PURE__*/ $constructor("ZodExactOptional", (inst, def) => {
	$ZodExactOptional.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
	return new ZodExactOptional({
		type: "optional",
		innerType
	});
}
var ZodNullable = /*@__PURE__*/ $constructor("ZodNullable", (inst, def) => {
	$ZodNullable.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
	return new ZodNullable({
		type: "nullable",
		innerType
	});
}
var ZodDefault = /*@__PURE__*/ $constructor("ZodDefault", (inst, def) => {
	$ZodDefault.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
	inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
	return new ZodDefault({
		type: "default",
		innerType,
		get defaultValue() {
			return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
		}
	});
}
var ZodPrefault = /*@__PURE__*/ $constructor("ZodPrefault", (inst, def) => {
	$ZodPrefault.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
	return new ZodPrefault({
		type: "prefault",
		innerType,
		get defaultValue() {
			return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
		}
	});
}
var ZodNonOptional = /*@__PURE__*/ $constructor("ZodNonOptional", (inst, def) => {
	$ZodNonOptional.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
	return new ZodNonOptional({
		type: "nonoptional",
		innerType,
		...normalizeParams(params)
	});
}
var ZodCatch = /*@__PURE__*/ $constructor("ZodCatch", (inst, def) => {
	$ZodCatch.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
	inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
	return new ZodCatch({
		type: "catch",
		innerType,
		catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
	});
}
var ZodPipe = /*@__PURE__*/ $constructor("ZodPipe", (inst, def) => {
	$ZodPipe.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
	inst.in = def.in;
	inst.out = def.out;
});
function pipe(in_, out) {
	return new ZodPipe({
		type: "pipe",
		in: in_,
		out
	});
}
var ZodReadonly = /*@__PURE__*/ $constructor("ZodReadonly", (inst, def) => {
	$ZodReadonly.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
	return new ZodReadonly({
		type: "readonly",
		innerType
	});
}
var ZodCustom = /*@__PURE__*/ $constructor("ZodCustom", (inst, def) => {
	$ZodCustom.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
	return /* @__PURE__ */ _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
	return /* @__PURE__ */ _superRefine(fn, params);
}
//#endregion
//#region electron/main/backups/dataSafetyService.ts
/**
* 本地数据安全服务。
* 负责完整 JSON 备份、导入校验、恢复前快照和单事务恢复。
*/
var BACKUP_FORMAT = "desktop-workspace-backup";
var BACKUP_FORMAT_VERSION = 1;
var MAX_BACKUP_BYTES = 100 * 1024 * 1024;
var AUTOMATIC_BACKUP_PREFIX = "automatic-backup-";
var nullableIsoDateSchema = string().datetime().nullable();
var booleanIntegerSchema = union([literal(0), literal(1)]);
var categoryRowSchema = object({
	id: string().uuid(),
	name: string(),
	color: string(),
	sort_order: number().int(),
	created_at: string().datetime(),
	updated_at: string().datetime()
}).strict();
var tagRowSchema = object({
	id: string().uuid(),
	name: string(),
	normalized_name: string(),
	color: string().nullable(),
	created_at: string().datetime(),
	updated_at: string().datetime()
}).strict();
var itemRowSchema = object({
	id: string().uuid(),
	type: _enum(["note", "todo"]),
	title: string(),
	content: string(),
	content_format: literal("markdown"),
	status: _enum([
		"active",
		"archived",
		"deleted"
	]),
	todo_status: _enum(["pending", "completed"]).nullable(),
	priority: _enum([
		"none",
		"low",
		"medium",
		"high"
	]),
	category_id: string().uuid().nullable(),
	is_favorite: booleanIntegerSchema,
	due_at: nullableIsoDateSchema,
	completed_at: nullableIsoDateSchema,
	created_at: string().datetime(),
	updated_at: string().datetime(),
	archived_at: nullableIsoDateSchema,
	deleted_at: nullableIsoDateSchema,
	revision: number().int().positive()
}).strict();
var itemTagRowSchema = object({
	item_id: string().uuid(),
	tag_id: string().uuid(),
	created_at: string().datetime()
}).strict();
var reminderRuleRowSchema = object({
	id: string().uuid(),
	item_id: string().uuid(),
	kind: _enum(["once", "recurring"]),
	timezone: string(),
	scheduled_at: nullableIsoDateSchema,
	recurrence_json: string().nullable(),
	status: _enum([
		"active",
		"paused",
		"cancelled",
		"completed"
	]),
	source_text: string().nullable(),
	parse_snapshot: string().nullable(),
	next_trigger_at: nullableIsoDateSchema,
	created_at: string().datetime(),
	updated_at: string().datetime()
}).strict();
var reminderInstanceRowSchema = object({
	id: string().uuid(),
	rule_id: string().uuid(),
	item_id: string().uuid(),
	trigger_at: string().datetime(),
	status: _enum([
		"scheduled",
		"fired",
		"completed",
		"dismissed",
		"snoozed",
		"cancelled",
		"missed"
	]),
	fired_at: nullableIsoDateSchema,
	handled_at: nullableIsoDateSchema,
	snoozed_from_id: string().uuid().nullable(),
	notification_key: string(),
	created_at: string().datetime(),
	updated_at: string().datetime()
}).strict();
var settingRowSchema = object({
	key: string(),
	value_json: string().refine((value) => {
		try {
			JSON.parse(value);
			return true;
		} catch {
			return false;
		}
	}),
	updated_at: string().datetime()
}).strict();
var stickyWindowRowSchema = object({
	id: string().uuid(),
	item_id: string().uuid(),
	x: number().int().nullable(),
	y: number().int().nullable(),
	width: number().int().min(220),
	height: number().int().min(140),
	display_id: string().nullable(),
	always_on_top: booleanIntegerSchema,
	opacity: number().min(.8).max(1),
	theme: _enum([
		"yellow",
		"blue",
		"green",
		"pink",
		"white"
	]),
	is_minimal: booleanIntegerSchema,
	is_open: booleanIntegerSchema,
	updated_at: string().datetime()
}).strict();
var backupDocumentSchema = object({
	format: literal(BACKUP_FORMAT),
	formatVersion: literal(BACKUP_FORMAT_VERSION),
	schemaVersion: number().int().positive(),
	appVersion: string().min(1),
	exportedAt: string().datetime(),
	data: object({
		categories: array(categoryRowSchema),
		tags: array(tagRowSchema),
		items: array(itemRowSchema),
		itemTags: array(itemTagRowSchema),
		reminderRules: array(reminderRuleRowSchema),
		reminderInstances: array(reminderInstanceRowSchema),
		settings: array(settingRowSchema),
		stickyWindowStates: array(stickyWindowRowSchema)
	}).strict()
}).strict();
var DataSafetyError = class extends Error {
	code;
	constructor(code, message) {
		super(message);
		this.code = code;
		this.name = "DataSafetyError";
	}
};
var DataSafetyService = class {
	database;
	databasePath;
	dataDirectory;
	applicationVersion;
	schemaVersion;
	logger;
	backupDirectory;
	pendingRestores = /* @__PURE__ */ new Map();
	constructor(database, databasePath, dataDirectory, applicationVersion, schemaVersion, logger) {
		this.database = database;
		this.databasePath = databasePath;
		this.dataDirectory = dataDirectory;
		this.applicationVersion = applicationVersion;
		this.schemaVersion = schemaVersion;
		this.logger = logger;
		this.backupDirectory = path.join(dataDirectory, "backups");
		mkdirSync(this.backupDirectory, { recursive: true });
	}
	getStatus() {
		return {
			dataDirectory: this.dataDirectory,
			databasePath: this.databasePath,
			backupDirectory: this.backupDirectory,
			logDirectory: this.logger.directory,
			recentBackupAt: this.getRecentBackupAt(),
			recentAutomaticBackupAt: this.getRecentBackupAt(AUTOMATIC_BACKUP_PREFIX)
		};
	}
	exportBackup(targetPath) {
		const document = this.createBackupDocument();
		writeFileSync(targetPath, JSON.stringify(document, null, 2), "utf8");
		this.logger.info("backup.exported", {
			schemaVersion: document.schemaVersion,
			itemCount: document.data.items.length,
			reminderCount: document.data.reminderRules.length
		});
	}
	createAutomaticBackup(retentionCount) {
		const document = this.createBackupDocument();
		const timestamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
		const targetPath = path.join(this.backupDirectory, `${AUTOMATIC_BACKUP_PREFIX}${timestamp}.json`);
		writeFileSync(targetPath, JSON.stringify(document, null, 2), "utf8");
		this.rotateAutomaticBackups(retentionCount);
		this.logger.info("backup.automatic.completed", {
			retentionCount,
			schemaVersion: document.schemaVersion,
			itemCount: document.data.items.length
		});
		return targetPath;
	}
	exportMarkdown(targetDirectory, itemId) {
		mkdirSync(targetDirectory, { recursive: true });
		const rows = this.database.prepare(`
        SELECT items.*, categories.name AS category_name
        FROM items
        LEFT JOIN categories ON categories.id = items.category_id
        WHERE items.status <> 'deleted'
          AND (? IS NULL OR items.id = ?)
        ORDER BY items.updated_at DESC
      `).all(itemId ?? null, itemId ?? null);
		if (itemId && !rows.length) throw new DataSafetyError("MARKDOWN_EXPORT_FAILED", "要导出的条目不存在或已删除。");
		const tagStatement = this.database.prepare(`
      SELECT tags.name
      FROM tags
      INNER JOIN item_tags ON item_tags.tag_id = tags.id
      WHERE item_tags.item_id = ?
      ORDER BY tags.name COLLATE NOCASE
    `);
		for (const row of rows) {
			const tags = tagStatement.all(String(row.id)).map((tag) => String(tag.name));
			const title = String(row.title || "");
			const content = String(row.content || "");
			const fallbackTitle = content.split(/\r?\n/).find((line) => line.trim())?.trim();
			const displayTitle = title || fallbackTitle || "未命名条目";
			const frontmatter = [
				"---",
				`title: ${JSON.stringify(displayTitle)}`,
				`type: ${String(row.type)}`,
				`status: ${String(row.status)}`,
				`category: ${JSON.stringify(row.category_name ?? null)}`,
				`tags: ${JSON.stringify(tags)}`,
				`createdAt: ${JSON.stringify(row.created_at)}`,
				`updatedAt: ${JSON.stringify(row.updated_at)}`,
				"---",
				""
			].join("\n");
			const fileName = `${sanitizeMarkdownFileName(displayTitle)}-${String(row.id).slice(0, 8)}.md`;
			writeFileSync(path.join(targetDirectory, fileName), `${frontmatter}${content}${content.endsWith("\n") ? "" : "\n"}`, "utf8");
		}
		this.logger.info("markdown.exported", {
			exportedCount: rows.length,
			scope: itemId ? "single" : "all"
		});
		return { exportedCount: rows.length };
	}
	selectRestoreFile(filePath) {
		if (!existsSync(filePath) || statSync(filePath).size > MAX_BACKUP_BYTES) throw new DataSafetyError("BACKUP_INVALID", "备份文件不存在或超过 100 MB，请重新选择。");
		let source;
		try {
			source = JSON.parse(readFileSync(filePath, "utf8"));
		} catch {
			throw new DataSafetyError("BACKUP_INVALID", "无法读取该文件，请选择由桌面工作台导出的完整 JSON 备份。");
		}
		const parsed = backupDocumentSchema.safeParse(source);
		if (!parsed.success) throw new DataSafetyError("BACKUP_INVALID", "备份结构不完整或字段无效，当前数据未发生任何变化。");
		if (parsed.data.schemaVersion !== this.schemaVersion) throw new DataSafetyError("BACKUP_INCOMPATIBLE", `备份数据库版本为 ${parsed.data.schemaVersion}，当前应用仅支持版本 ${this.schemaVersion}。`);
		const selectionId = randomUUID();
		this.pendingRestores.clear();
		this.pendingRestores.set(selectionId, parsed.data);
		this.logger.info("backup.validated", {
			schemaVersion: parsed.data.schemaVersion,
			itemCount: parsed.data.data.items.length
		});
		return {
			selectionId,
			fileName: path.basename(filePath),
			schemaVersion: parsed.data.schemaVersion,
			appVersion: parsed.data.appVersion,
			exportedAt: parsed.data.exportedAt,
			counts: this.getCounts(parsed.data)
		};
	}
	restoreSelected(selectionId) {
		const document = this.pendingRestores.get(selectionId);
		if (!document) throw new DataSafetyError("BACKUP_INVALID", "恢复确认已过期，请重新选择备份文件。");
		const snapshotPath = path.join(this.backupDirectory, `before-restore-${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-")}.json`);
		const currentDocument = this.createBackupDocument();
		writeFileSync(snapshotPath, JSON.stringify(currentDocument, null, 2), "utf8");
		const restore = this.database.transaction(() => {
			this.database.exec(`
        DELETE FROM reminder_instances;
        DELETE FROM reminder_rules;
        DELETE FROM sticky_window_states;
        DELETE FROM item_tags;
        DELETE FROM items;
        DELETE FROM tags;
        DELETE FROM categories;
        DELETE FROM settings;
      `);
			this.restoreCategories(document);
			this.restoreTags(document);
			this.restoreItems(document);
			this.restoreItemTags(document);
			this.restoreReminderRules(document);
			this.restoreReminderInstances(document);
			this.restoreSettings(document);
			this.restoreStickyWindowStates(document);
		});
		try {
			restore();
			this.pendingRestores.delete(selectionId);
			this.logger.info("backup.restored", {
				schemaVersion: document.schemaVersion,
				itemCount: document.data.items.length,
				reminderCount: document.data.reminderRules.length
			});
			return {
				snapshotPath,
				counts: this.getCounts(document)
			};
		} catch (error) {
			this.logger.error("backup.restore.failed", error, { schemaVersion: document.schemaVersion });
			throw new DataSafetyError("BACKUP_RESTORE_FAILED", "恢复未完成，事务已自动回滚，原有数据保持不变。");
		}
	}
	createBackupDocument() {
		return backupDocumentSchema.parse({
			format: BACKUP_FORMAT,
			formatVersion: BACKUP_FORMAT_VERSION,
			schemaVersion: this.schemaVersion,
			appVersion: this.applicationVersion,
			exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
			data: {
				categories: this.database.prepare("SELECT * FROM categories").all(),
				tags: this.database.prepare("SELECT * FROM tags").all(),
				items: this.database.prepare("SELECT * FROM items").all(),
				itemTags: this.database.prepare("SELECT * FROM item_tags").all(),
				reminderRules: this.database.prepare("SELECT * FROM reminder_rules").all(),
				reminderInstances: this.database.prepare("SELECT * FROM reminder_instances").all(),
				settings: this.database.prepare("SELECT * FROM settings").all(),
				stickyWindowStates: this.database.prepare("SELECT * FROM sticky_window_states").all()
			}
		});
	}
	getCounts(document) {
		return {
			items: document.data.items.length,
			categories: document.data.categories.length,
			tags: document.data.tags.length,
			reminders: document.data.reminderRules.length,
			stickyWindows: document.data.stickyWindowStates.length
		};
	}
	getRecentBackupAt(prefix) {
		if (!existsSync(this.backupDirectory)) return null;
		return readdirSync(this.backupDirectory).filter((fileName) => fileName.endsWith(".json") && (!prefix || fileName.startsWith(prefix))).map((fileName) => statSync(path.join(this.backupDirectory, fileName)).mtime).sort((left, right) => right.getTime() - left.getTime())[0]?.toISOString() ?? null;
	}
	rotateAutomaticBackups(retentionCount) {
		readdirSync(this.backupDirectory).filter((fileName) => fileName.startsWith(AUTOMATIC_BACKUP_PREFIX) && fileName.endsWith(".json")).map((fileName) => ({
			fileName,
			modifiedAt: statSync(path.join(this.backupDirectory, fileName)).mtimeMs
		})).sort((left, right) => right.modifiedAt - left.modifiedAt).slice(Math.max(1, retentionCount)).forEach(({ fileName }) => unlinkSync(path.join(this.backupDirectory, fileName)));
	}
	restoreCategories(document) {
		const insert = this.database.prepare(`
      INSERT INTO categories
        (id, name, color, sort_order, created_at, updated_at)
      VALUES
        (@id, @name, @color, @sort_order, @created_at, @updated_at)
    `);
		document.data.categories.forEach((row) => insert.run(row));
	}
	restoreTags(document) {
		const insert = this.database.prepare(`
      INSERT INTO tags
        (id, name, normalized_name, color, created_at, updated_at)
      VALUES
        (@id, @name, @normalized_name, @color, @created_at, @updated_at)
    `);
		document.data.tags.forEach((row) => insert.run(row));
	}
	restoreItems(document) {
		const insert = this.database.prepare(`
      INSERT INTO items (
        id, type, title, content, content_format, status, todo_status, priority,
        category_id, is_favorite, due_at, completed_at, created_at, updated_at,
        archived_at, deleted_at, revision
      ) VALUES (
        @id, @type, @title, @content, @content_format, @status, @todo_status,
        @priority, @category_id, @is_favorite, @due_at, @completed_at,
        @created_at, @updated_at, @archived_at, @deleted_at, @revision
      )
    `);
		document.data.items.forEach((row) => insert.run(row));
	}
	restoreItemTags(document) {
		const insert = this.database.prepare(`
      INSERT INTO item_tags (item_id, tag_id, created_at)
      VALUES (@item_id, @tag_id, @created_at)
    `);
		document.data.itemTags.forEach((row) => insert.run(row));
	}
	restoreReminderRules(document) {
		const insert = this.database.prepare(`
      INSERT INTO reminder_rules (
        id, item_id, kind, timezone, scheduled_at, recurrence_json, status,
        source_text, parse_snapshot, next_trigger_at, created_at, updated_at
      ) VALUES (
        @id, @item_id, @kind, @timezone, @scheduled_at, @recurrence_json,
        @status, @source_text, @parse_snapshot, @next_trigger_at, @created_at,
        @updated_at
      )
    `);
		document.data.reminderRules.forEach((row) => insert.run(row));
	}
	restoreReminderInstances(document) {
		const insert = this.database.prepare(`
      INSERT INTO reminder_instances (
        id, rule_id, item_id, trigger_at, status, fired_at, handled_at,
        snoozed_from_id, notification_key, created_at, updated_at
      ) VALUES (
        @id, @rule_id, @item_id, @trigger_at, @status, @fired_at, @handled_at,
        @snoozed_from_id, @notification_key, @created_at, @updated_at
      )
    `);
		document.data.reminderInstances.forEach((row) => insert.run(row));
	}
	restoreSettings(document) {
		const insert = this.database.prepare(`
      INSERT INTO settings (key, value_json, updated_at)
      VALUES (@key, @value_json, @updated_at)
    `);
		document.data.settings.forEach((row) => insert.run(row));
	}
	restoreStickyWindowStates(document) {
		const insert = this.database.prepare(`
      INSERT INTO sticky_window_states (
        id, item_id, x, y, width, height, display_id, always_on_top, opacity,
        theme, is_minimal, is_open, updated_at
      ) VALUES (
        @id, @item_id, @x, @y, @width, @height, @display_id, @always_on_top,
        @opacity, @theme, @is_minimal, @is_open, @updated_at
      )
    `);
		document.data.stickyWindowStates.forEach((row) => insert.run(row));
	}
};
function sanitizeMarkdownFileName(value) {
	const sanitized = value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/g, "").trim().slice(0, 80);
	const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
	if (!sanitized) return "未命名条目";
	return reserved.test(sanitized) ? `_${sanitized}` : sanitized;
}
//#endregion
//#region electron/main/database/migrations.ts
var DATABASE_MIGRATIONS = [
	{
		version: 1,
		description: "创建应用迁移记录表",
		migrate(database) {
			database.exec("CREATE TABLE IF NOT EXISTS app_migrations (version INTEGER PRIMARY KEY, description TEXT NOT NULL, applied_at TEXT NOT NULL);");
		}
	},
	{
		version: 2,
		description: "创建条目、分类、标签及关联表",
		migrate(database) {
			database.exec(`CREATE TABLE categories (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE, color TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE items (id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('note', 'todo')), title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '', content_format TEXT NOT NULL DEFAULT 'markdown', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived', 'deleted')), todo_status TEXT CHECK(todo_status IN ('pending', 'completed')), priority TEXT NOT NULL DEFAULT 'none' CHECK(priority IN ('none', 'low', 'medium', 'high')), category_id TEXT REFERENCES categories(id) ON DELETE SET NULL, is_favorite INTEGER NOT NULL DEFAULT 0, due_at TEXT, completed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT, deleted_at TEXT, revision INTEGER NOT NULL DEFAULT 1); CREATE TABLE item_tags (item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE, created_at TEXT NOT NULL, PRIMARY KEY (item_id, tag_id)); CREATE INDEX idx_items_status_updated_at ON items(status, updated_at DESC); CREATE INDEX idx_items_category_id ON items(category_id); CREATE INDEX idx_items_due_at ON items(due_at); CREATE INDEX idx_item_tags_tag_id ON item_tags(tag_id);`);
			const now = (/* @__PURE__ */ new Date()).toISOString();
			const insert = database.prepare("INSERT OR IGNORE INTO categories (id, name, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)");
			insert.run("4e5435f8-f980-4e12-86cc-62a529497591", "工作", "#3978f6", 1, now, now);
			insert.run("f678ef0b-4d66-4e86-9f18-50a340b6b0ee", "学习", "#4fc18f", 2, now, now);
			insert.run("36cad037-64be-4ea6-a7c5-68bc3fb2bfad", "生活", "#f4a700", 3, now, now);
		}
	},
	{
		version: 3,
		description: "创建提醒规则与提醒实例表",
		migrate(database) {
			database.exec(`CREATE TABLE reminder_rules (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('once', 'recurring')), timezone TEXT NOT NULL, scheduled_at TEXT, recurrence_json TEXT, status TEXT NOT NULL CHECK(status IN ('active', 'paused', 'cancelled', 'completed')), source_text TEXT, parse_snapshot TEXT, next_trigger_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE reminder_instances (id TEXT PRIMARY KEY, rule_id TEXT NOT NULL REFERENCES reminder_rules(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, trigger_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('scheduled', 'fired', 'completed', 'dismissed', 'snoozed', 'cancelled', 'missed')), fired_at TEXT, handled_at TEXT, snoozed_from_id TEXT, notification_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE INDEX idx_reminder_instances_schedule ON reminder_instances(status, trigger_at); CREATE INDEX idx_reminder_rules_item ON reminder_rules(item_id);`);
		}
	},
	{
		version: 4,
		description: "创建应用设置与桌面便签状态表",
		migrate(database) {
			database.exec(`
        CREATE TABLE settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE sticky_window_states (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL UNIQUE REFERENCES items(id) ON DELETE CASCADE,
          x INTEGER,
          y INTEGER,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          display_id TEXT,
          always_on_top INTEGER NOT NULL DEFAULT 1,
          opacity REAL NOT NULL DEFAULT 1 CHECK(opacity >= 0.8 AND opacity <= 1),
          theme TEXT NOT NULL DEFAULT 'yellow'
            CHECK(theme IN ('yellow', 'blue', 'green', 'pink', 'white')),
          is_minimal INTEGER NOT NULL DEFAULT 0,
          is_open INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX idx_sticky_window_states_open ON sticky_window_states(is_open);
      `);
		}
	},
	{
		version: 5,
		description: "为条目启用 FTS5 全文检索",
		migrate(database) {
			database.exec(`
        CREATE VIRTUAL TABLE items_fts USING fts5(
          title,
          content,
          content='items',
          content_rowid='rowid',
          tokenize='trigram'
        );
        CREATE TRIGGER items_fts_insert AFTER INSERT ON items BEGIN
          INSERT INTO items_fts(rowid, title, content)
          VALUES (new.rowid, new.title, new.content);
        END;
        CREATE TRIGGER items_fts_delete AFTER DELETE ON items BEGIN
          INSERT INTO items_fts(items_fts, rowid, title, content)
          VALUES ('delete', old.rowid, old.title, old.content);
        END;
        CREATE TRIGGER items_fts_update AFTER UPDATE OF title, content ON items BEGIN
          INSERT INTO items_fts(items_fts, rowid, title, content)
          VALUES ('delete', old.rowid, old.title, old.content);
          INSERT INTO items_fts(rowid, title, content)
          VALUES (new.rowid, new.title, new.content);
        END;
        INSERT INTO items_fts(rowid, title, content)
        SELECT rowid, title, content FROM items;
      `);
		}
	}
];
//#endregion
//#region electron/main/database/sqliteDatabase.ts
/**
* SQLite 连接与迁移管理。
* 原生驱动使用 createRequire 在主进程运行时加载，避免 Vite 内联后丢失 CommonJS 的 __dirname。
*/
var Database = createRequire(import.meta.url)("better-sqlite3");
var SqliteDatabase = class {
	logger;
	database;
	databasePath = "";
	constructor(logger) {
		this.logger = logger;
	}
	async initialize(userDataPath) {
		const databaseDirectory = path.join(userDataPath, "database");
		mkdirSync(databaseDirectory, { recursive: true });
		this.databasePath = path.join(databaseDirectory, "desktop-workspace.db");
		this.database = new Database(this.databasePath);
		this.database.pragma("journal_mode = WAL");
		this.database.pragma("foreign_keys = ON");
		this.database.pragma("busy_timeout = 5000");
		await this.runMigrations(userDataPath);
		this.database.prepare("SELECT 1").get();
		return {
			path: this.databasePath,
			schemaVersion: this.getSchemaVersion()
		};
	}
	getConnection() {
		if (!this.database) throw new Error("数据库尚未初始化");
		return this.database;
	}
	getHealth() {
		return {
			path: this.databasePath,
			schemaVersion: this.getSchemaVersion()
		};
	}
	close() {
		this.database?.close();
		this.database = void 0;
	}
	async runMigrations(userDataPath) {
		const database = this.getConnection();
		database.exec(`
      CREATE TABLE IF NOT EXISTS app_migrations (
        version INTEGER PRIMARY KEY,
        description TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
		const executedVersions = new Set(database.prepare("SELECT version FROM app_migrations").all().map((row) => Number(row.version)));
		const pendingMigrations = DATABASE_MIGRATIONS.filter((migration) => !executedVersions.has(migration.version));
		if (executedVersions.size && pendingMigrations.length) {
			const backupDirectory = path.join(userDataPath, "backups");
			mkdirSync(backupDirectory, { recursive: true });
			const backupPath = path.join(backupDirectory, `before-migration-v${pendingMigrations[0]?.version}-${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-")}.db`);
			await database.backup(backupPath);
			this.logger?.info("database.migration.snapshot-created", {
				currentVersion: Math.max(...executedVersions),
				targetVersion: pendingMigrations.at(-1)?.version ?? 0
			});
		}
		for (const migration of pendingMigrations) try {
			database.transaction(() => {
				migration.migrate(database);
				database.prepare("INSERT INTO app_migrations (version, description, applied_at) VALUES (?, ?, ?)").run(migration.version, migration.description, (/* @__PURE__ */ new Date()).toISOString());
			})();
			this.logger?.info("database.migration.completed", { version: migration.version });
		} catch (error) {
			this.logger?.error("database.migration.failed", error, { version: migration.version });
			throw error;
		}
	}
	getSchemaVersion() {
		if (!this.database) return 0;
		return this.database.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM app_migrations").get().version;
	}
};
//#endregion
//#region shared/ipc.ts
var IPC_CHANNELS = {
	applicationHealth: "application:health",
	applicationSettingsGet: "application:settings:get",
	applicationSettingsUpdate: "application:settings:update",
	applicationSettingsChanged: "application:settings:changed",
	applicationDataRestored: "application:data-restored",
	applicationMenuAction: "application:menu-action",
	dataSafetyStatus: "data-safety:status",
	backupExport: "data-safety:backup:export",
	backupSelectRestore: "data-safety:backup:select-restore",
	backupRestore: "data-safety:backup:restore",
	dataDirectoryOpen: "data-safety:directory:data:open",
	backupDirectoryOpen: "data-safety:directory:backup:open",
	diagnosticExport: "data-safety:diagnostics:export",
	markdownExportAll: "data-safety:markdown:export-all",
	markdownExportItem: "data-safety:markdown:export-item",
	externalOpen: "application:external:open",
	windowControl: "window:control",
	windowCloseRequested: "window:close-requested",
	windowCloseDecision: "window:close-decision",
	quickCapture: "window:quick-capture",
	quickCaptureHide: "window:quick-capture:hide",
	quickCaptureDraftGet: "quick-capture:draft:get",
	quickCaptureDraftSave: "quick-capture:draft:save",
	stickyOpen: "window:sticky:open",
	stickyClose: "window:sticky:close",
	stickyStateGet: "sticky:state:get",
	stickyStateUpdate: "sticky:state:update",
	itemList: "items:list",
	itemGet: "items:get",
	itemCreate: "items:create",
	itemUpdate: "items:update",
	itemRemove: "items:remove",
	itemRestore: "items:restore",
	itemChanged: "items:changed",
	itemRemoved: "items:removed",
	categoryList: "organization:categories:list",
	categoryCreate: "organization:categories:create",
	tagList: "organization:tags:list",
	tagCreate: "organization:tags:create",
	reminderAgenda: "reminders:agenda",
	reminderParse: "reminders:parse",
	reminderCreate: "reminders:create",
	reminderComplete: "reminders:complete",
	reminderDismiss: "reminders:dismiss",
	reminderSnooze: "reminders:snooze",
	reminderRulesList: "reminders:rules:list",
	reminderRecurringAction: "reminders:recurring:action"
};
//#endregion
//#region electron/main/ipc/registerDataSafetyIpcHandlers.ts
/**
* 数据安全 IPC 边界。
* 文件选择、目录打开和日志导出均由主进程执行，渲染进程只接收结构化结果。
*/
var selectionIdSchema = string().uuid();
var itemIdSchema = string().uuid();
function getParentWindow(event) {
	return BrowserWindow.fromWebContents(event.sender) ?? void 0;
}
async function showSaveDialog(event, options) {
	const parentWindow = getParentWindow(event);
	return parentWindow ? dialog.showSaveDialog(parentWindow, options) : dialog.showSaveDialog(options);
}
async function showOpenDialog(event, options) {
	const parentWindow = getParentWindow(event);
	return parentWindow ? dialog.showOpenDialog(parentWindow, options) : dialog.showOpenDialog(options);
}
function createErrorResult(error, fallbackMessage) {
	if (error instanceof DataSafetyError) return {
		status: "error",
		code: error.code,
		message: error.message
	};
	return {
		status: "error",
		code: "UNKNOWN",
		message: fallbackMessage
	};
}
function registerDataSafetyIpcHandlers(options) {
	ipcMain.handle(IPC_CHANNELS.dataSafetyStatus, () => options.dataSafetyService.getStatus());
	const handleMarkdownExport = async (event, itemId) => {
		try {
			const result = await showOpenDialog(event, {
				title: itemId ? "导出当前 Markdown 条目" : "批量导出 Markdown 条目",
				buttonLabel: "选择导出目录",
				properties: ["openDirectory", "createDirectory"]
			});
			const targetDirectory = result.filePaths[0];
			if (result.canceled || !targetDirectory) return {
				status: "cancelled",
				message: "已取消 Markdown 导出。"
			};
			const exported = options.dataSafetyService.exportMarkdown(targetDirectory, itemId);
			return {
				status: "success",
				message: itemId ? "当前条目已导出为 Markdown。" : `已导出 ${exported.exportedCount} 个 Markdown 文件。`,
				data: exported
			};
		} catch (error) {
			options.logger.error("markdown.export.failed", error);
			return {
				status: "error",
				code: "MARKDOWN_EXPORT_FAILED",
				message: "Markdown 导出失败，请检查目标目录后重试。"
			};
		}
	};
	ipcMain.handle(IPC_CHANNELS.markdownExportAll, (event) => handleMarkdownExport(event));
	ipcMain.handle(IPC_CHANNELS.markdownExportItem, (event, itemId) => handleMarkdownExport(event, itemIdSchema.parse(itemId)));
	ipcMain.handle(IPC_CHANNELS.backupExport, async (event) => {
		try {
			const result = await showSaveDialog(event, {
				title: "导出完整数据备份",
				defaultPath: path.join(options.dataSafetyService.backupDirectory, `desktop-workspace-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`),
				filters: [{
					name: "JSON 备份",
					extensions: ["json"]
				}]
			});
			if (result.canceled || !result.filePath) return {
				status: "cancelled",
				message: "已取消导出，数据未发生变化。"
			};
			options.dataSafetyService.exportBackup(result.filePath);
			return {
				status: "success",
				message: "完整 JSON 备份已导出。"
			};
		} catch (error) {
			options.logger.error("backup.export.failed", error);
			return createErrorResult(error, "备份导出失败，请检查保存位置后重试。");
		}
	});
	ipcMain.handle(IPC_CHANNELS.backupSelectRestore, async (event) => {
		try {
			const result = await showOpenDialog(event, {
				title: "选择要恢复的备份",
				properties: ["openFile"],
				filters: [{
					name: "JSON 备份",
					extensions: ["json"]
				}]
			});
			const filePath = result.filePaths[0];
			if (result.canceled || !filePath) return {
				status: "cancelled",
				message: "已取消选择，当前数据未发生变化。"
			};
			return {
				status: "success",
				message: "备份校验通过，请确认覆盖风险。",
				data: options.dataSafetyService.selectRestoreFile(filePath)
			};
		} catch (error) {
			options.logger.error("backup.validation.failed", error);
			return createErrorResult(error, "备份校验失败，当前数据未发生任何变化。");
		}
	});
	ipcMain.handle(IPC_CHANNELS.backupRestore, (_event, selectionId) => {
		try {
			const restored = options.dataSafetyService.restoreSelected(selectionIdSchema.parse(selectionId));
			options.onRestored();
			return {
				status: "success",
				message: "数据恢复完成，恢复前快照已保存在备份目录。",
				data: { counts: restored.counts }
			};
		} catch (error) {
			options.logger.error("backup.restore.request-failed", error);
			return createErrorResult(error, "恢复未完成，原有数据保持不变，请导出诊断日志后重试。");
		}
	});
	ipcMain.handle(IPC_CHANNELS.dataDirectoryOpen, async () => {
		return await shell.openPath(options.dataSafetyService.getStatus().dataDirectory) ? {
			status: "error",
			code: "DIRECTORY_OPEN_FAILED",
			message: "无法打开数据目录，请复制路径后手动访问。"
		} : {
			status: "success",
			message: "数据目录已打开。"
		};
	});
	ipcMain.handle(IPC_CHANNELS.backupDirectoryOpen, async () => {
		return await shell.openPath(options.dataSafetyService.backupDirectory) ? {
			status: "error",
			code: "DIRECTORY_OPEN_FAILED",
			message: "无法打开备份目录，请复制路径后手动访问。"
		} : {
			status: "success",
			message: "备份目录已打开。"
		};
	});
	ipcMain.handle(IPC_CHANNELS.diagnosticExport, async (event) => {
		try {
			const result = await showSaveDialog(event, {
				title: "导出脱敏诊断日志",
				defaultPath: path.join(options.dataSafetyService.backupDirectory, `desktop-workspace-diagnostics-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`),
				filters: [{
					name: "JSON 诊断日志",
					extensions: ["json"]
				}]
			});
			if (result.canceled || !result.filePath) return {
				status: "cancelled",
				message: "已取消导出诊断日志。"
			};
			options.logger.exportDiagnosticBundle(result.filePath, {
				applicationVersion: options.applicationVersion,
				schemaVersion: options.schemaVersion,
				platform: process.platform,
				architecture: process.arch
			});
			options.logger.info("diagnostics.exported");
			return {
				status: "success",
				message: "脱敏诊断日志已导出。"
			};
		} catch (error) {
			options.logger.error("diagnostics.export.failed", error);
			return {
				status: "error",
				code: "DIAGNOSTIC_EXPORT_FAILED",
				message: "诊断日志导出失败，请检查保存位置后重试。"
			};
		}
	});
}
//#endregion
//#region electron/main/ipc/registerIpcHandlers.ts
/**
* IPC 处理器注册。
* 请求在边界处做运行时校验，避免渲染进程构造未定义的窗口操作与数据结构。
*/
var idSchema = string().uuid();
var windowControlSchema = _enum([
	"minimize",
	"toggle-maximize",
	"close"
]);
var mainWindowCloseDecisionSchema = object({
	action: _enum([
		"tray",
		"quit",
		"cancel"
	]),
	doNotAskAgain: boolean()
}).strict();
var itemTypeSchema = _enum(["note", "todo"]);
var itemStatusSchema = _enum(["active", "archived"]);
var todoStatusSchema = _enum(["pending", "completed"]).nullable();
var prioritySchema = _enum([
	"none",
	"low",
	"medium",
	"high"
]);
var itemQuerySchema = object({
	status: itemStatusSchema.optional(),
	type: itemTypeSchema.optional(),
	todoStatus: _enum(["pending", "completed"]).optional(),
	categoryId: idSchema.nullable().optional(),
	tagId: idSchema.optional(),
	favoriteOnly: boolean().optional(),
	search: string().max(300).optional(),
	limit: number().int().min(1).max(500).optional()
}).strict();
var createItemSchema = object({
	type: itemTypeSchema.optional(),
	title: string().max(300).optional(),
	content: string().max(2e5).optional(),
	categoryId: idSchema.nullable().optional(),
	tagIds: array(idSchema).max(50).optional(),
	dueAt: string().datetime().nullable().optional()
}).strict();
var updateItemSchema = createItemSchema.partial().extend({
	priority: prioritySchema.optional(),
	isFavorite: boolean().optional(),
	todoStatus: todoStatusSchema.optional(),
	status: itemStatusSchema.optional(),
	expectedRevision: number().int().positive().optional()
}).strict();
var createCategorySchema = object({
	name: string().trim().min(1).max(50),
	color: string().regex(/^#[0-9a-fA-F]{6}$/)
}).strict();
var createTagSchema = object({
	name: string().trim().min(1).max(50),
	color: string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional()
}).strict();
var reminderAgendaSchema = object({
	startAt: string().datetime(),
	endAt: string().datetime()
}).strict();
var parseReminderSchema = object({
	text: string().trim().min(1).max(500),
	timezone: string().trim().min(1).max(100)
}).strict();
var createReminderSchema = object({
	itemId: idSchema,
	scheduledAt: string().datetime(),
	timezone: string().trim().min(1).max(100),
	sourceText: string().max(500).optional(),
	title: string().max(300).optional(),
	recurrence: object({
		frequency: _enum([
			"daily",
			"weekly",
			"monthly"
		]),
		interval: number().int().min(1).max(365),
		byWeekday: array(number().int().min(0).max(6)).max(7).optional(),
		byMonthDay: array(number().int().min(1).max(31)).max(31).optional(),
		isLastDayOfMonth: boolean().optional(),
		hour: number().int().min(0).max(23),
		minute: number().int().min(0).max(59),
		startAt: string().datetime()
	}).strict().optional()
}).strict();
var recurringReminderActionSchema = _enum([
	"pause",
	"resume",
	"cancel"
]);
var externalUrlSchema = string().url().refine((value) => {
	const protocol = new URL(value).protocol;
	return protocol === "https:" || protocol === "http:" || protocol === "mailto:";
});
var snoozeReminderSchema = number().int().min(1).max(1440);
var applicationSettingsSchema = object({
	theme: _enum([
		"system",
		"light",
		"dark"
	]).optional(),
	quickCaptureShortcut: string().trim().min(3).max(100).optional(),
	closeBehavior: _enum(["tray", "quit"]).optional(),
	confirmBeforeClose: boolean().optional(),
	notificationSound: boolean().optional(),
	missedReminderPolicy: _enum([
		"last-24-hours",
		"all",
		"ignore"
	]).optional(),
	automaticBackupEnabled: boolean().optional(),
	automaticBackupFrequency: _enum([
		"daily",
		"weekly",
		"monthly"
	]).nullable().optional(),
	automaticBackupRetention: number().int().min(1).max(100).nullable().optional()
}).strict();
var quickCaptureDraftSchema = object({
	content: string().max(2e5),
	type: itemTypeSchema,
	categoryId: idSchema.nullable(),
	tagIds: array(idSchema).max(50)
}).strict();
var stickyStateUpdateSchema = object({
	alwaysOnTop: boolean().optional(),
	opacity: number().min(.8).max(1).optional(),
	theme: _enum([
		"yellow",
		"blue",
		"green",
		"pink",
		"white"
	]).optional(),
	isMinimal: boolean().optional()
}).strict();
function registerIpcHandlers(options) {
	ipcMain.handle(IPC_CHANNELS.applicationHealth, () => {
		const databaseHealth = options.database.getHealth();
		return {
			database: "ready",
			databasePath: databaseHealth.path,
			schemaVersion: databaseHealth.schemaVersion,
			shortcutRegistered: options.settingsService.getShortcutStatus().registered
		};
	});
	ipcMain.handle(IPC_CHANNELS.applicationSettingsGet, () => options.getSettingsSnapshot());
	ipcMain.handle(IPC_CHANNELS.externalOpen, (_event, url) => shell.openExternal(externalUrlSchema.parse(url)));
	ipcMain.handle(IPC_CHANNELS.applicationSettingsUpdate, (_event, input) => {
		options.settingsService.updateApplicationSettings(applicationSettingsSchema.parse(input));
		options.automaticBackupScheduler.refresh();
		const snapshot = options.getSettingsSnapshot();
		options.windowManager.broadcastSettingsChanged(snapshot);
		return snapshot;
	});
	ipcMain.handle(IPC_CHANNELS.windowControl, (_event, action) => options.windowManager.controlMainWindow(windowControlSchema.parse(action)));
	ipcMain.handle(IPC_CHANNELS.quickCapture, () => options.windowManager.openQuickCapture());
	ipcMain.handle(IPC_CHANNELS.windowCloseDecision, (_event, input) => {
		const decision = mainWindowCloseDecisionSchema.parse(input);
		if (decision.action !== "cancel" && decision.doNotAskAgain) {
			options.settingsService.updateApplicationSettings({
				closeBehavior: decision.action,
				confirmBeforeClose: false
			});
			options.windowManager.broadcastSettingsChanged(options.getSettingsSnapshot());
		}
		options.windowManager.resolveMainWindowClose(decision.action);
	});
	ipcMain.handle(IPC_CHANNELS.quickCaptureHide, () => options.windowManager.hideQuickCapture());
	ipcMain.handle(IPC_CHANNELS.quickCaptureDraftGet, () => options.settingsService.getQuickCaptureDraft());
	ipcMain.handle(IPC_CHANNELS.quickCaptureDraftSave, (_event, draft) => {
		options.settingsService.saveQuickCaptureDraft(quickCaptureDraftSchema.parse(draft));
	});
	ipcMain.handle(IPC_CHANNELS.stickyOpen, (_event, itemId) => {
		const id = idSchema.parse(itemId);
		const item = options.itemService.get(id);
		if (!item || item.status === "deleted") throw new Error("无法为已删除或不存在的条目打开便签。");
		options.windowManager.openSticky(id);
	});
	ipcMain.handle(IPC_CHANNELS.stickyClose, (_event, itemId) => options.windowManager.closeSticky(idSchema.parse(itemId)));
	ipcMain.handle(IPC_CHANNELS.stickyStateGet, (_event, itemId) => options.stickyWindowService.get(idSchema.parse(itemId)));
	ipcMain.handle(IPC_CHANNELS.stickyStateUpdate, (_event, itemId, input) => options.windowManager.updateStickyState(idSchema.parse(itemId), stickyStateUpdateSchema.parse(input)));
	ipcMain.handle(IPC_CHANNELS.itemList, (_event, query) => options.itemService.list(itemQuerySchema.parse(query)));
	ipcMain.handle(IPC_CHANNELS.itemGet, (_event, id) => options.itemService.get(idSchema.parse(id)));
	ipcMain.handle(IPC_CHANNELS.itemCreate, (event, input) => {
		const item = options.itemService.create(createItemSchema.parse(input));
		options.windowManager.broadcastItemChanged(item, event.sender.id);
		return item;
	});
	ipcMain.handle(IPC_CHANNELS.itemUpdate, (event, id, input) => {
		const item = options.itemService.update(idSchema.parse(id), updateItemSchema.parse(input));
		options.windowManager.broadcastItemChanged(item, event.sender.id);
		return item;
	});
	ipcMain.handle(IPC_CHANNELS.itemRemove, (event, id) => {
		const itemId = idSchema.parse(id);
		options.itemService.remove(itemId);
		options.windowManager.closeSticky(itemId);
		options.windowManager.broadcastItemRemoved(itemId, event.sender.id);
	});
	ipcMain.handle(IPC_CHANNELS.itemRestore, (event, id) => {
		const item = options.itemService.restore(idSchema.parse(id));
		options.windowManager.broadcastItemChanged(item, event.sender.id);
		return item;
	});
	ipcMain.handle(IPC_CHANNELS.categoryList, () => options.itemService.listCategories());
	ipcMain.handle(IPC_CHANNELS.categoryCreate, (_event, input) => options.itemService.createCategory(createCategorySchema.parse(input)));
	ipcMain.handle(IPC_CHANNELS.tagList, () => options.itemService.listTags());
	ipcMain.handle(IPC_CHANNELS.tagCreate, (_event, input) => options.itemService.createTag(createTagSchema.parse(input)));
	ipcMain.handle(IPC_CHANNELS.reminderAgenda, (_event, query) => options.reminderService.listAgenda(reminderAgendaSchema.parse(query)));
	ipcMain.handle(IPC_CHANNELS.reminderParse, (_event, input) => options.reminderService.parse(parseReminderSchema.parse(input)));
	ipcMain.handle(IPC_CHANNELS.reminderCreate, (_event, input) => {
		const reminder = options.reminderService.create(createReminderSchema.parse(input));
		options.reminderScheduler.rescan();
		return reminder;
	});
	ipcMain.handle(IPC_CHANNELS.reminderComplete, (_event, instanceId) => options.reminderService.complete(idSchema.parse(instanceId)));
	ipcMain.handle(IPC_CHANNELS.reminderDismiss, (_event, instanceId) => options.reminderService.dismiss(idSchema.parse(instanceId)));
	ipcMain.handle(IPC_CHANNELS.reminderRulesList, (_event, itemId) => options.reminderService.listRules(idSchema.parse(itemId)));
	ipcMain.handle(IPC_CHANNELS.reminderRecurringAction, (_event, ruleId, action) => {
		const rule = options.reminderService.updateRecurring(idSchema.parse(ruleId), recurringReminderActionSchema.parse(action));
		options.reminderScheduler.rescan();
		return rule;
	});
	ipcMain.handle(IPC_CHANNELS.reminderSnooze, (_event, instanceId, minutes) => {
		const reminder = options.reminderService.snooze(idSchema.parse(instanceId), snoozeReminderSchema.parse(minutes));
		options.reminderScheduler.rescan();
		return reminder;
	});
}
//#endregion
//#region electron/main/logging/localLogger.ts
/**
* 本地技术日志。
* 日志字段会在写入前过滤用户正文和敏感文本，并按日期、大小和总文件数轮转。
*/
var MAX_LOG_FILE_BYTES = 1024 * 1024;
var MAX_LOG_FILES = 10;
var MAX_DIAGNOSTIC_BYTES = 5 * 1024 * 1024;
var SENSITIVE_KEY_PATTERN = /(content|title|text|body|source|draft|note|tag|clipboard|password|token)/i;
function toDateStamp(date = /* @__PURE__ */ new Date()) {
	return date.toISOString().slice(0, 10);
}
function sanitizeContext(context) {
	return Object.fromEntries(Object.entries(context).filter(([key]) => !SENSITIVE_KEY_PATTERN.test(key)).map(([key, value]) => {
		if (value === null || typeof value === "boolean" || typeof value === "number") return [key, value];
		return [key, typeof value === "string" ? value.slice(0, 200) : String(value)];
	}));
}
var LocalLogger = class {
	directory;
	constructor(userDataPath) {
		this.directory = path.join(userDataPath, "logs");
	}
	initialize() {
		mkdirSync(this.directory, { recursive: true });
		this.removeExpiredFiles();
	}
	info(event, context = {}) {
		this.write("info", event, context);
	}
	warn(event, context = {}) {
		this.write("warn", event, context);
	}
	error(event, error, context = {}) {
		this.write("error", event, {
			...context,
			errorType: error instanceof Error ? error.name : typeof error
		});
	}
	exportDiagnosticBundle(targetPath, metadata) {
		const logFiles = this.listLogFiles();
		let remainingBytes = MAX_DIAGNOSTIC_BYTES;
		const logs = logFiles.flatMap((fileName) => {
			if (remainingBytes <= 0) return [];
			const content = readFileSync(path.join(this.directory, fileName), "utf8").slice(0, remainingBytes);
			remainingBytes -= Buffer.byteLength(content);
			return [{
				fileName,
				content
			}];
		});
		writeFileSync(targetPath, JSON.stringify({
			format: "desktop-workspace-diagnostics",
			exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
			metadata,
			privacy: "该文件仅包含应用版本、数据库版本和经过脱敏的技术日志，不包含笔记正文、标题、标签或完整提醒原文。",
			logs
		}, null, 2), "utf8");
	}
	write(level, event, context) {
		try {
			mkdirSync(this.directory, { recursive: true });
			let filePath = path.join(this.directory, `${toDateStamp()}.log`);
			if (existsSync(filePath) && statSync(filePath).size >= MAX_LOG_FILE_BYTES) {
				const rotatedPath = path.join(this.directory, `${toDateStamp()}-${Date.now()}.log`);
				renameSync(filePath, rotatedPath);
			}
			filePath = path.join(this.directory, `${toDateStamp()}.log`);
			appendFileSync(filePath, `${JSON.stringify({
				timestamp: (/* @__PURE__ */ new Date()).toISOString(),
				level,
				event: event.slice(0, 120),
				context: sanitizeContext(context)
			})}\n`, "utf8");
			this.removeExpiredFiles();
		} catch {}
	}
	listLogFiles() {
		if (!existsSync(this.directory)) return [];
		return readdirSync(this.directory).filter((fileName) => fileName.endsWith(".log")).sort((left, right) => {
			const leftTime = statSync(path.join(this.directory, left)).mtimeMs;
			return statSync(path.join(this.directory, right)).mtimeMs - leftTime;
		});
	}
	removeExpiredFiles() {
		this.listLogFiles().slice(MAX_LOG_FILES).forEach((fileName) => unlinkSync(path.join(this.directory, fileName)));
	}
};
//#endregion
//#region electron/main/notifications/reminderNotifier.ts
/**
* 系统提醒通知适配器。
* 操作按钮在不支持的平台会自动降级，用户仍可在应用内处理提醒。
*/
function createReminderNotifier(reminderService, getScheduler, windowManager, settingsService) {
	return (title, instanceId) => {
		if (!Notification.isSupported()) return;
		const notification = new Notification({
			title: "桌面工作台提醒",
			body: title,
			silent: !settingsService.getApplicationSettings().notificationSound,
			actions: [
				{
					type: "button",
					text: "完成"
				},
				{
					type: "button",
					text: "稍后 10 分钟"
				},
				{
					type: "button",
					text: "忽略"
				}
			]
		});
		notification.on("click", () => windowManager.showMainWindow());
		notification.on("action", (_event, index) => {
			if (index === 0) reminderService.complete(instanceId);
			if (index === 1) reminderService.snooze(instanceId, 10);
			if (index === 2) reminderService.dismiss(instanceId);
			getScheduler()?.rescan();
		});
		notification.show();
	};
}
//#endregion
//#region electron/main/repositories/itemRepository.ts
/**
* 条目数据访问层。
* 所有写操作在主进程事务中完成，渲染进程无法接触 SQL 或数据库连接。
*/
var HIGHLIGHT_START = "";
var HIGHLIGHT_END = "";
var ItemRepository = class {
	database;
	constructor(database) {
		this.database = database;
	}
	list(query = {}) {
		const clauses = ["i.status <> 'deleted'"];
		const parameters = [];
		const searchKeyword = query.search?.trim() ?? "";
		const useFullTextSearch = supportsTrigramQuery(searchKeyword);
		if (query.status) {
			clauses.push("i.status = ?");
			parameters.push(query.status);
		} else clauses.push("i.status = 'active'");
		if (query.type) {
			clauses.push("i.type = ?");
			parameters.push(query.type);
		}
		if (query.todoStatus) {
			clauses.push("i.todo_status = ?");
			parameters.push(query.todoStatus);
		}
		if (query.categoryId === null) clauses.push("i.category_id IS NULL");
		if (typeof query.categoryId === "string") {
			clauses.push("i.category_id = ?");
			parameters.push(query.categoryId);
		}
		if (query.favoriteOnly) clauses.push("i.is_favorite = 1");
		if (query.tagId) {
			clauses.push("EXISTS (SELECT 1 FROM item_tags filter_item_tag WHERE filter_item_tag.item_id = i.id AND filter_item_tag.tag_id = ?)");
			parameters.push(query.tagId);
		}
		if (searchKeyword && !useFullTextSearch) {
			clauses.push("(LOWER(i.title) LIKE LOWER(?) OR LOWER(i.content) LIKE LOWER(?))");
			const keyword = `%${searchKeyword}%`;
			parameters.push(keyword, keyword);
		}
		const limit = Math.min(Math.max(query.limit ?? 100, 1), 500);
		const fullTextProjection = useFullTextSearch ? `,
          highlight(items_fts, 0, '${HIGHLIGHT_START}', '${HIGHLIGHT_END}') AS highlighted_title,
          snippet(items_fts, 1, '${HIGHLIGHT_START}', '${HIGHLIGHT_END}', '?', 32) AS highlighted_content,
          bm25(items_fts, 8.0, 1.0) AS search_rank` : "";
		const fullTextJoin = useFullTextSearch ? "INNER JOIN items_fts ON items_fts.rowid = i.rowid" : "";
		if (useFullTextSearch) {
			clauses.push("items_fts MATCH ?");
			parameters.push(createFtsQuery(searchKeyword));
		}
		return this.database.prepare(`
      SELECT i.* ${fullTextProjection} FROM items i
      ${fullTextJoin}
      WHERE ${clauses.join(" AND ")}
      ORDER BY ${useFullTextSearch ? "search_rank ASC," : ""} i.updated_at DESC
      LIMIT ?
    `).all(...parameters, limit).map((row) => this.toSummary(row, searchKeyword));
	}
	get(id) {
		const row = this.database.prepare("SELECT * FROM items WHERE id = ?").get(id);
		return row ? this.toDetail(row) : null;
	}
	create(input) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const id = randomUUID();
		const type = input.type ?? "note";
		const todoStatus = type === "todo" ? "pending" : null;
		this.database.transaction(() => {
			this.database.prepare(`
        INSERT INTO items (id, type, title, content, content_format, status, todo_status, priority, category_id, is_favorite, due_at, completed_at, created_at, updated_at, revision)
        VALUES (?, ?, ?, ?, 'markdown', 'active', ?, 'none', ?, 0, ?, NULL, ?, ?, 1)
      `).run(id, type, input.title ?? "", input.content ?? "", todoStatus, input.categoryId ?? null, input.dueAt ?? null, now, now);
			this.replaceTags(id, input.tagIds ?? [], now);
		})();
		return this.requireItem(id);
	}
	update(id, input) {
		const current = this.requireItem(id);
		if (input.expectedRevision !== void 0 && input.expectedRevision !== current.revision) throw new Error("条目已被其他窗口更新，请刷新后重试。");
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const nextType = input.type ?? current.type;
		const nextTodoStatus = this.resolveTodoStatus(current, nextType, input.todoStatus);
		const nextCompletedAt = nextTodoStatus === "completed" ? current.completedAt ?? now : null;
		const nextStatus = input.status ?? current.status;
		const nextArchivedAt = nextStatus === "archived" ? current.archivedAt ?? now : null;
		const nextPriority = input.priority ?? current.priority;
		const nextFavorite = input.isFavorite ?? current.isFavorite;
		const nextCategoryId = input.categoryId === void 0 ? current.categoryId : input.categoryId;
		const nextDueAt = input.dueAt === void 0 ? current.dueAt : input.dueAt;
		this.database.transaction(() => {
			this.database.prepare(`
        UPDATE items
        SET type = ?, title = ?, content = ?, status = ?, todo_status = ?, priority = ?, category_id = ?, is_favorite = ?, due_at = ?, completed_at = ?, archived_at = ?, updated_at = ?, revision = revision + 1
        WHERE id = ?
      `).run(nextType, input.title ?? current.title, input.content ?? current.content, nextStatus, nextTodoStatus, nextPriority, nextCategoryId, nextFavorite ? 1 : 0, nextDueAt, nextCompletedAt, nextStatus === "active" ? null : nextArchivedAt, now, id);
			if (input.tagIds) this.replaceTags(id, input.tagIds, now);
		})();
		return this.requireItem(id);
	}
	softDelete(id) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		this.database.prepare(`
      UPDATE items SET status = 'deleted', deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?
    `).run(now, now, id);
	}
	restore(id) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		this.database.prepare(`
      UPDATE items SET status = 'active', deleted_at = NULL, archived_at = NULL, updated_at = ?, revision = revision + 1 WHERE id = ?
    `).run(now, id);
		return this.requireItem(id);
	}
	listCategories() {
		return this.database.prepare("SELECT id, name, color, sort_order, created_at, updated_at FROM categories ORDER BY sort_order ASC, name ASC").all().map((row) => {
			const value = row;
			return {
				id: value.id,
				name: value.name,
				color: value.color,
				sortOrder: value.sort_order,
				createdAt: value.created_at,
				updatedAt: value.updated_at
			};
		});
	}
	createCategory(input) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const id = randomUUID();
		const maximumOrder = this.database.prepare("SELECT COALESCE(MAX(sort_order), 0) AS value FROM categories").get();
		this.database.prepare(`
      INSERT INTO categories (id, name, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, input.name.trim(), input.color, maximumOrder.value + 1, now, now);
		return this.listCategories().find((category) => category.id === id);
	}
	listTags() {
		return this.database.prepare("SELECT id, name, color, created_at, updated_at FROM tags ORDER BY name COLLATE NOCASE ASC").all().map((row) => {
			const value = row;
			return {
				id: value.id,
				name: value.name,
				color: value.color,
				createdAt: value.created_at,
				updatedAt: value.updated_at
			};
		});
	}
	createTag(input) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const name = input.name.trim();
		const id = randomUUID();
		this.database.prepare(`
      INSERT INTO tags (id, name, normalized_name, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, name.toLocaleLowerCase(), input.color ?? null, now, now);
		return this.listTags().find((tag) => tag.id === id);
	}
	requireItem(id) {
		const item = this.get(id);
		if (!item) throw new Error("条目不存在或已被删除。");
		return item;
	}
	replaceTags(itemId, tagIds, now) {
		const uniqueTagIds = [...new Set(tagIds)];
		if (uniqueTagIds.length) {
			const placeholders = uniqueTagIds.map(() => "?").join(", ");
			if (this.database.prepare(`SELECT COUNT(*) AS count FROM tags WHERE id IN (${placeholders})`).get(...uniqueTagIds).count !== uniqueTagIds.length) throw new Error("关联标签不存在。");
		}
		this.database.prepare("DELETE FROM item_tags WHERE item_id = ?").run(itemId);
		const insertTag = this.database.prepare("INSERT INTO item_tags (item_id, tag_id, created_at) VALUES (?, ?, ?)");
		uniqueTagIds.forEach((tagId) => insertTag.run(itemId, tagId, now));
	}
	resolveTodoStatus(current, nextType, requestedStatus) {
		if (nextType === "note") return null;
		if (requestedStatus !== void 0) return requestedStatus;
		return current.type === "todo" ? current.todoStatus ?? "pending" : "pending";
	}
	toDetail(row) {
		return {
			id: row.id,
			type: row.type,
			title: row.title,
			content: row.content,
			contentFormat: row.content_format,
			status: row.status,
			todoStatus: row.todo_status,
			priority: row.priority,
			categoryId: row.category_id,
			isFavorite: Boolean(row.is_favorite),
			dueAt: row.due_at,
			completedAt: row.completed_at,
			createdAt: row.created_at,
			updatedAt: row.updated_at,
			archivedAt: row.archived_at,
			deletedAt: row.deleted_at,
			revision: row.revision,
			tags: this.getItemTags(row.id)
		};
	}
	toSummary(row, searchKeyword = "") {
		const detail = this.toDetail(row);
		const highlightedContent = row.highlighted_content?.replace(/\s+/g, " ").trim();
		const contentPreview = highlightedContent ? stripHighlightMarkers(highlightedContent) : detail.content.replace(/\s+/g, " ").trim().slice(0, 120);
		const summary = {
			...detail,
			contentPreview
		};
		if (searchKeyword) summary.searchHighlight = {
			title: row.highlighted_title ? parseHighlightSegments(row.highlighted_title) : createHighlightSegments(detail.title, searchKeyword),
			contentPreview: highlightedContent ? parseHighlightSegments(highlightedContent) : createHighlightSegments(contentPreview, searchKeyword)
		};
		return summary;
	}
	getItemTags(itemId) {
		return this.database.prepare(`
      SELECT t.id, t.name, t.color, t.created_at, t.updated_at FROM tags t
      INNER JOIN item_tags item_tag ON item_tag.tag_id = t.id WHERE item_tag.item_id = ? ORDER BY t.name COLLATE NOCASE
    `).all(itemId).map((row) => {
			const value = row;
			return {
				id: value.id,
				name: value.name,
				color: value.color,
				createdAt: value.created_at,
				updatedAt: value.updated_at
			};
		});
	}
};
function supportsTrigramQuery(keyword) {
	if (!keyword) return false;
	return keyword.split(/\s+/).filter(Boolean).every((term) => [...term].length >= 3);
}
function createFtsQuery(keyword) {
	return keyword.split(/\s+/).filter(Boolean).map((term) => `"${term.replace(/"/g, "\"\"")}"`).join(" AND ");
}
function stripHighlightMarkers(value) {
	return value.replaceAll(HIGHLIGHT_START, "").replaceAll(HIGHLIGHT_END, "");
}
function parseHighlightSegments(value) {
	const segments = [];
	let highlighted = false;
	let cursor = 0;
	for (let index = 0; index < value.length; index += 1) {
		const marker = value[index];
		if (marker !== HIGHLIGHT_START && marker !== HIGHLIGHT_END) continue;
		if (index > cursor) segments.push({
			text: value.slice(cursor, index),
			highlighted
		});
		highlighted = marker === HIGHLIGHT_START;
		cursor = index + 1;
	}
	if (cursor < value.length) segments.push({
		text: value.slice(cursor),
		highlighted
	});
	return segments;
}
function createHighlightSegments(value, keyword) {
	if (!value || !keyword) return value ? [{
		text: value,
		highlighted: false
	}] : [];
	const normalizedValue = value.toLocaleLowerCase();
	const normalizedKeyword = keyword.toLocaleLowerCase();
	const segments = [];
	let cursor = 0;
	let matchIndex = normalizedValue.indexOf(normalizedKeyword);
	while (matchIndex >= 0) {
		if (matchIndex > cursor) segments.push({
			text: value.slice(cursor, matchIndex),
			highlighted: false
		});
		segments.push({
			text: value.slice(matchIndex, matchIndex + keyword.length),
			highlighted: true
		});
		cursor = matchIndex + keyword.length;
		matchIndex = normalizedValue.indexOf(normalizedKeyword, cursor);
	}
	if (cursor < value.length) segments.push({
		text: value.slice(cursor),
		highlighted: false
	});
	return segments.length ? segments : [{
		text: value,
		highlighted: false
	}];
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/tzTokenizeDate/index.js
/**
* Returns the [year, month, day, hour, minute, seconds] tokens of the provided
* `date` as it will be rendered in the `timeZone`.
*/
function tzTokenizeDate(date, timeZone) {
	const dtf = getDateTimeFormat(timeZone);
	return "formatToParts" in dtf ? partsOffset(dtf, date) : hackyOffset(dtf, date);
}
var typeToPos = {
	year: 0,
	month: 1,
	day: 2,
	hour: 3,
	minute: 4,
	second: 5
};
function partsOffset(dtf, date) {
	try {
		const formatted = dtf.formatToParts(date);
		const filled = [];
		for (let i = 0; i < formatted.length; i++) {
			const pos = typeToPos[formatted[i].type];
			if (pos !== void 0) filled[pos] = parseInt(formatted[i].value, 10);
		}
		return filled;
	} catch (error) {
		if (error instanceof RangeError) return [NaN];
		throw error;
	}
}
function hackyOffset(dtf, date) {
	const formatted = dtf.format(date);
	const parsed = /(\d+)\/(\d+)\/(\d+),? (\d+):(\d+):(\d+)/.exec(formatted);
	return [
		parseInt(parsed[3], 10),
		parseInt(parsed[1], 10),
		parseInt(parsed[2], 10),
		parseInt(parsed[4], 10),
		parseInt(parsed[5], 10),
		parseInt(parsed[6], 10)
	];
}
var dtfCache = {};
var testDateFormatted = new Intl.DateTimeFormat("en-US", {
	hourCycle: "h23",
	timeZone: "America/New_York",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit"
}).format(/* @__PURE__ */ new Date("2014-06-25T04:00:00.123Z"));
var hourCycleSupported = testDateFormatted === "06/25/2014, 00:00:00" || testDateFormatted === "‎06‎/‎25‎/‎2014‎ ‎00‎:‎00‎:‎00";
function getDateTimeFormat(timeZone) {
	if (!dtfCache[timeZone]) dtfCache[timeZone] = hourCycleSupported ? new Intl.DateTimeFormat("en-US", {
		hourCycle: "h23",
		timeZone,
		year: "numeric",
		month: "numeric",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	}) : new Intl.DateTimeFormat("en-US", {
		hour12: false,
		timeZone,
		year: "numeric",
		month: "numeric",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	});
	return dtfCache[timeZone];
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/newDateUTC/index.js
/**
* Use instead of `new Date(Date.UTC(...))` to support years below 100 which doesn't work
* otherwise due to the nature of the
* [`Date` constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date#interpretation_of_two-digit_years.
*
* For `Date.UTC(...)`, use `newDateUTC(...).getTime()`.
*/
function newDateUTC(fullYear, month, day, hour, minute, second, millisecond) {
	const utcDate = /* @__PURE__ */ new Date(0);
	utcDate.setUTCFullYear(fullYear, month, day);
	utcDate.setUTCHours(hour, minute, second, millisecond);
	return utcDate;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/tzParseTimezone/index.js
var MILLISECONDS_IN_HOUR$1 = 36e5;
var MILLISECONDS_IN_MINUTE$1 = 6e4;
var patterns$1 = {
	timezone: /([Z+-].*)$/,
	timezoneZ: /^(Z)$/,
	timezoneHH: /^([+-]\d{2})$/,
	timezoneHHMM: /^([+-])(\d{2}):?(\d{2})$/
};
function tzParseTimezone(timezoneString, date, isUtcDate) {
	if (!timezoneString) return 0;
	let token = patterns$1.timezoneZ.exec(timezoneString);
	if (token) return 0;
	let hours;
	let absoluteOffset;
	token = patterns$1.timezoneHH.exec(timezoneString);
	if (token) {
		hours = parseInt(token[1], 10);
		if (!validateTimezone(hours)) return NaN;
		return -(hours * MILLISECONDS_IN_HOUR$1);
	}
	token = patterns$1.timezoneHHMM.exec(timezoneString);
	if (token) {
		hours = parseInt(token[2], 10);
		const minutes = parseInt(token[3], 10);
		if (!validateTimezone(hours, minutes)) return NaN;
		absoluteOffset = Math.abs(hours) * MILLISECONDS_IN_HOUR$1 + minutes * MILLISECONDS_IN_MINUTE$1;
		return token[1] === "+" ? -absoluteOffset : absoluteOffset;
	}
	if (isValidTimezoneIANAString(timezoneString)) {
		date = new Date(date || Date.now());
		const offset = calcOffset(isUtcDate ? date : toUtcDate(date), timezoneString);
		return -(isUtcDate ? offset : fixOffset(date, offset, timezoneString));
	}
	return NaN;
}
function toUtcDate(date) {
	return newDateUTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
}
function calcOffset(date, timezoneString) {
	const tokens = tzTokenizeDate(date, timezoneString);
	const asUTC = newDateUTC(tokens[0], tokens[1] - 1, tokens[2], tokens[3] % 24, tokens[4], tokens[5], 0).getTime();
	let asTS = date.getTime();
	const over = asTS % 1e3;
	asTS -= over >= 0 ? over : 1e3 + over;
	return asUTC - asTS;
}
function fixOffset(date, offset, timezoneString) {
	let utcGuess = date.getTime() - offset;
	const o2 = calcOffset(new Date(utcGuess), timezoneString);
	if (offset === o2) return offset;
	utcGuess -= o2 - offset;
	const o3 = calcOffset(new Date(utcGuess), timezoneString);
	if (o2 === o3) return o2;
	return Math.max(o2, o3);
}
function validateTimezone(hours, minutes) {
	return -23 <= hours && hours <= 23 && (minutes == null || 0 <= minutes && minutes <= 59);
}
var validIANATimezoneCache = {};
function isValidTimezoneIANAString(timeZoneString) {
	if (validIANATimezoneCache[timeZoneString]) return true;
	try {
		new Intl.DateTimeFormat(void 0, { timeZone: timeZoneString });
		validIANATimezoneCache[timeZoneString] = true;
		return true;
	} catch (error) {
		return false;
	}
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/getTimezoneOffsetInMilliseconds/index.js
/**
* Google Chrome as of 67.0.3396.87 introduced timezones with offset that includes seconds.
* They usually appear for dates that denote time before the timezones were introduced
* (e.g. for 'Europe/Prague' timezone the offset is GMT+00:57:44 before 1 October 1891
* and GMT+01:00:00 after that date)
*
* Date#getTimezoneOffset returns the offset in minutes and would return 57 for the example above,
* which would lead to incorrect calculations.
*
* This function returns the timezone offset in milliseconds that takes seconds in account.
*/
function getTimezoneOffsetInMilliseconds(date) {
	const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()));
	utcDate.setUTCFullYear(date.getFullYear());
	return +date - +utcDate;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/tzPattern/index.js
/** Regex to identify the presence of a time zone specifier in a date string */
var tzPattern = /(Z|[+-]\d{2}(?::?\d{2})?| UTC| [a-zA-Z]+\/[a-zA-Z_]+(?:\/[a-zA-Z_]+)?)$/;
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/toDate/index.js
var MILLISECONDS_IN_HOUR = 36e5;
var MILLISECONDS_IN_MINUTE = 6e4;
var DEFAULT_ADDITIONAL_DIGITS = 2;
var patterns = {
	dateTimePattern: /^([0-9W+-]+)(T| )(.*)/,
	datePattern: /^([0-9W+-]+)(.*)/,
	plainTime: /:/,
	YY: /^(\d{2})$/,
	YYY: [
		/^([+-]\d{2})$/,
		/^([+-]\d{3})$/,
		/^([+-]\d{4})$/
	],
	YYYY: /^(\d{4})/,
	YYYYY: [
		/^([+-]\d{4})/,
		/^([+-]\d{5})/,
		/^([+-]\d{6})/
	],
	MM: /^-(\d{2})$/,
	DDD: /^-?(\d{3})$/,
	MMDD: /^-?(\d{2})-?(\d{2})$/,
	Www: /^-?W(\d{2})$/,
	WwwD: /^-?W(\d{2})-?(\d{1})$/,
	HH: /^(\d{2}([.,]\d*)?)$/,
	HHMM: /^(\d{2}):?(\d{2}([.,]\d*)?)$/,
	HHMMSS: /^(\d{2}):?(\d{2}):?(\d{2}([.,]\d*)?)$/,
	timeZone: tzPattern
};
/**
* @name toDate
* @category Common Helpers
* @summary Convert the given argument to an instance of Date.
*
* @description
* Convert the given argument to an instance of Date.
*
* If the argument is an instance of Date, the function returns its clone.
*
* If the argument is a number, it is treated as a timestamp.
*
* If an argument is a string, the function tries to parse it.
* Function accepts complete ISO 8601 formats as well as partial implementations.
* ISO 8601: http://en.wikipedia.org/wiki/ISO_8601
* If the function cannot parse the string or the values are invalid, it returns Invalid Date.
*
* If the argument is none of the above, the function returns Invalid Date.
*
* **Note**: *all* Date arguments passed to any *date-fns* function is processed by `toDate`.
* All *date-fns* functions will throw `RangeError` if `options.additionalDigits` is not 0, 1, 2 or undefined.
*
* @param argument the value to convert
* @param options the object with options. See [Options]{@link https://date-fns.org/docs/Options}
* @param {0|1|2} [options.additionalDigits=2] - the additional number of digits in the extended year format
* @param {string} [options.timeZone=''] - used to specify the IANA time zone offset of a date String.
*
* @returns the parsed date in the local time zone
* @throws {TypeError} 1 argument required
* @throws {RangeError} `options.additionalDigits` must be 0, 1 or 2
*
* @example
* // Convert string '2014-02-11T11:30:30' to date:
* const result = toDate('2014-02-11T11:30:30')
* //=> Tue Feb 11 2014 11:30:30
*
* @example
* // Convert string '+02014101' to date,
* // if the additional number of digits in the extended year format is 1:
* const result = toDate('+02014101', {additionalDigits: 1})
* //=> Fri Apr 11 2014 00:00:00
*/
function toDate(argument, options = {}) {
	if (arguments.length < 1) throw new TypeError("1 argument required, but only " + arguments.length + " present");
	if (argument === null) return /* @__PURE__ */ new Date(NaN);
	const additionalDigits = options.additionalDigits == null ? DEFAULT_ADDITIONAL_DIGITS : Number(options.additionalDigits);
	if (additionalDigits !== 2 && additionalDigits !== 1 && additionalDigits !== 0) throw new RangeError("additionalDigits must be 0, 1 or 2");
	if (argument instanceof Date || typeof argument === "object" && Object.prototype.toString.call(argument) === "[object Date]") return new Date(argument.getTime());
	else if (typeof argument === "number" || Object.prototype.toString.call(argument) === "[object Number]") return new Date(argument);
	else if (!(Object.prototype.toString.call(argument) === "[object String]")) return /* @__PURE__ */ new Date(NaN);
	const dateStrings = splitDateString(argument);
	const { year, restDateString } = parseYear(dateStrings.date, additionalDigits);
	const date = parseDate$1(restDateString, year);
	if (date === null || isNaN(date.getTime())) return /* @__PURE__ */ new Date(NaN);
	if (date) {
		const timestamp = date.getTime();
		let time = 0;
		let offset;
		if (dateStrings.time) {
			time = parseTime$1(dateStrings.time);
			if (time === null || isNaN(time)) return /* @__PURE__ */ new Date(NaN);
		}
		if (dateStrings.timeZone || options.timeZone) {
			offset = tzParseTimezone(dateStrings.timeZone || options.timeZone, new Date(timestamp + time));
			if (isNaN(offset)) return /* @__PURE__ */ new Date(NaN);
		} else {
			offset = getTimezoneOffsetInMilliseconds(new Date(timestamp + time));
			offset = getTimezoneOffsetInMilliseconds(new Date(timestamp + time + offset));
		}
		return new Date(timestamp + time + offset);
	} else return /* @__PURE__ */ new Date(NaN);
}
function splitDateString(dateString) {
	const dateStrings = {};
	let parts = patterns.dateTimePattern.exec(dateString);
	let timeString;
	if (!parts) {
		parts = patterns.datePattern.exec(dateString);
		if (parts) {
			dateStrings.date = parts[1];
			timeString = parts[2];
		} else {
			dateStrings.date = null;
			timeString = dateString;
		}
	} else {
		dateStrings.date = parts[1];
		timeString = parts[3];
	}
	if (timeString) {
		const token = patterns.timeZone.exec(timeString);
		if (token) {
			dateStrings.time = timeString.replace(token[1], "");
			dateStrings.timeZone = token[1].trim();
		} else dateStrings.time = timeString;
	}
	return dateStrings;
}
function parseYear(dateString, additionalDigits) {
	if (dateString) {
		const patternYYY = patterns.YYY[additionalDigits];
		const patternYYYYY = patterns.YYYYY[additionalDigits];
		let token = patterns.YYYY.exec(dateString) || patternYYYYY.exec(dateString);
		if (token) {
			const yearString = token[1];
			return {
				year: parseInt(yearString, 10),
				restDateString: dateString.slice(yearString.length)
			};
		}
		token = patterns.YY.exec(dateString) || patternYYY.exec(dateString);
		if (token) {
			const centuryString = token[1];
			return {
				year: parseInt(centuryString, 10) * 100,
				restDateString: dateString.slice(centuryString.length)
			};
		}
	}
	return { year: null };
}
function parseDate$1(dateString, year) {
	if (year === null) return null;
	let date;
	let month;
	let week;
	if (!dateString || !dateString.length) {
		date = /* @__PURE__ */ new Date(0);
		date.setUTCFullYear(year);
		return date;
	}
	let token = patterns.MM.exec(dateString);
	if (token) {
		date = /* @__PURE__ */ new Date(0);
		month = parseInt(token[1], 10) - 1;
		if (!validateDate(year, month)) return /* @__PURE__ */ new Date(NaN);
		date.setUTCFullYear(year, month);
		return date;
	}
	token = patterns.DDD.exec(dateString);
	if (token) {
		date = /* @__PURE__ */ new Date(0);
		const dayOfYear = parseInt(token[1], 10);
		if (!validateDayOfYearDate(year, dayOfYear)) return /* @__PURE__ */ new Date(NaN);
		date.setUTCFullYear(year, 0, dayOfYear);
		return date;
	}
	token = patterns.MMDD.exec(dateString);
	if (token) {
		date = /* @__PURE__ */ new Date(0);
		month = parseInt(token[1], 10) - 1;
		const day = parseInt(token[2], 10);
		if (!validateDate(year, month, day)) return /* @__PURE__ */ new Date(NaN);
		date.setUTCFullYear(year, month, day);
		return date;
	}
	token = patterns.Www.exec(dateString);
	if (token) {
		week = parseInt(token[1], 10) - 1;
		if (!validateWeekDate(week)) return /* @__PURE__ */ new Date(NaN);
		return dayOfISOWeekYear(year, week);
	}
	token = patterns.WwwD.exec(dateString);
	if (token) {
		week = parseInt(token[1], 10) - 1;
		const dayOfWeek = parseInt(token[2], 10) - 1;
		if (!validateWeekDate(week, dayOfWeek)) return /* @__PURE__ */ new Date(NaN);
		return dayOfISOWeekYear(year, week, dayOfWeek);
	}
	return null;
}
function parseTime$1(timeString) {
	let hours;
	let minutes;
	let token = patterns.HH.exec(timeString);
	if (token) {
		hours = parseFloat(token[1].replace(",", "."));
		if (!validateTime(hours)) return NaN;
		return hours % 24 * MILLISECONDS_IN_HOUR;
	}
	token = patterns.HHMM.exec(timeString);
	if (token) {
		hours = parseInt(token[1], 10);
		minutes = parseFloat(token[2].replace(",", "."));
		if (!validateTime(hours, minutes)) return NaN;
		return hours % 24 * MILLISECONDS_IN_HOUR + minutes * MILLISECONDS_IN_MINUTE;
	}
	token = patterns.HHMMSS.exec(timeString);
	if (token) {
		hours = parseInt(token[1], 10);
		minutes = parseInt(token[2], 10);
		const seconds = parseFloat(token[3].replace(",", "."));
		if (!validateTime(hours, minutes, seconds)) return NaN;
		return hours % 24 * MILLISECONDS_IN_HOUR + minutes * MILLISECONDS_IN_MINUTE + seconds * 1e3;
	}
	return null;
}
function dayOfISOWeekYear(isoWeekYear, week, day) {
	week = week || 0;
	day = day || 0;
	const date = /* @__PURE__ */ new Date(0);
	date.setUTCFullYear(isoWeekYear, 0, 4);
	const fourthOfJanuaryDay = date.getUTCDay() || 7;
	const diff = week * 7 + day + 1 - fourthOfJanuaryDay;
	date.setUTCDate(date.getUTCDate() + diff);
	return date;
}
var DAYS_IN_MONTH = [
	31,
	28,
	31,
	30,
	31,
	30,
	31,
	31,
	30,
	31,
	30,
	31
];
var DAYS_IN_MONTH_LEAP_YEAR = [
	31,
	29,
	31,
	30,
	31,
	30,
	31,
	31,
	30,
	31,
	30,
	31
];
function isLeapYearIndex(year) {
	return year % 400 === 0 || year % 4 === 0 && year % 100 !== 0;
}
function validateDate(year, month, date) {
	if (month < 0 || month > 11) return false;
	if (date != null) {
		if (date < 1) return false;
		const isLeapYear = isLeapYearIndex(year);
		if (isLeapYear && date > DAYS_IN_MONTH_LEAP_YEAR[month]) return false;
		if (!isLeapYear && date > DAYS_IN_MONTH[month]) return false;
	}
	return true;
}
function validateDayOfYearDate(year, dayOfYear) {
	if (dayOfYear < 1) return false;
	const isLeapYear = isLeapYearIndex(year);
	if (isLeapYear && dayOfYear > 366) return false;
	if (!isLeapYear && dayOfYear > 365) return false;
	return true;
}
function validateWeekDate(week, day) {
	if (week < 0 || week > 52) return false;
	if (day != null && (day < 0 || day > 6)) return false;
	return true;
}
function validateTime(hours, minutes, seconds) {
	if (hours < 0 || hours >= 25) return false;
	if (minutes != null && (minutes < 0 || minutes >= 60)) return false;
	if (seconds != null && (seconds < 0 || seconds >= 60)) return false;
	return true;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/toZonedTime/index.js
/**
* @name toZonedTime
* @category Time Zone Helpers
* @summary Get a date/time representing local time in a given time zone from the UTC date
*
* @description
* Returns a date instance with values representing the local time in the time zone
* specified of the UTC time from the date provided. In other words, when the new date
* is formatted it will show the equivalent hours in the target time zone regardless
* of the current system time zone.
*
* @param date the date with the relevant UTC time
* @param timeZone the time zone to get local time for, can be an offset or IANA time zone
* @param options the object with options. See [Options]{@link https://date-fns.org/docs/Options}
* @param {0|1|2} [options.additionalDigits=2] - passed to `toDate`. See [toDate]{@link https://date-fns.org/docs/toDate}
*
* @throws {TypeError} 2 arguments required
* @throws {RangeError} `options.additionalDigits` must be 0, 1 or 2
*
* @example
* // In June 10am UTC is 6am in New York (-04:00)
* const result = toZonedTime('2014-06-25T10:00:00.000Z', 'America/New_York')
* //=> Jun 25 2014 06:00:00
*/
function toZonedTime(date, timeZone, options) {
	date = toDate(date, options);
	const offsetMilliseconds = tzParseTimezone(timeZone, date, true);
	const d = new Date(date.getTime() - offsetMilliseconds);
	const resultDate = /* @__PURE__ */ new Date(0);
	resultDate.setFullYear(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
	resultDate.setHours(d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
	return resultDate;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/fromZonedTime/index.js
/**
* @name fromZonedTime
* @category Time Zone Helpers
* @summary Get the UTC date/time from a date representing local time in a given time zone
*
* @description
* Returns a date instance with the UTC time of the provided date of which the values
* represented the local time in the time zone specified. In other words, if the input
* date represented local time in time zone, the timestamp of the output date will
* give the equivalent UTC of that local time regardless of the current system time zone.
*
* @param date the date with values representing the local time
* @param timeZone the time zone of this local time, can be an offset or IANA time zone
* @param options the object with options. See [Options]{@link https://date-fns.org/docs/Options}
* @param {0|1|2} [options.additionalDigits=2] - passed to `toDate`. See [toDate]{@link https://date-fns.org/docs/toDate}
* @throws {TypeError} 2 arguments required
* @throws {RangeError} `options.additionalDigits` must be 0, 1 or 2
*
* @example
* // In June 10am in Los Angeles is 5pm UTC
* const result = fromZonedTime(new Date(2014, 5, 25, 10, 0, 0), 'America/Los_Angeles')
* //=> 2014-06-25T17:00:00.000Z
*/
function fromZonedTime(date, timeZone, options) {
	if (typeof date === "string" && !date.match(tzPattern)) return toDate(date, {
		...options,
		timeZone
	});
	date = toDate(date, options);
	const utc = newDateUTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()).getTime();
	const offsetMilliseconds = tzParseTimezone(timeZone, new Date(utc));
	return new Date(utc + offsetMilliseconds);
}
//#endregion
//#region electron/main/reminders/recurrenceCalculator.ts
/**
* 周期提醒下一次触发时间计算。
* 计算过程在规则时区内进行，最后统一转换为 UTC ISO 时间。
*/
var MAX_LOOKAHEAD_DAYS = 366 * 12;
function getNextRecurrenceAt(rule, timezone, after) {
	const localAfter = toZonedTime(after, timezone);
	const localStart = toZonedTime(new Date(rule.startAt), timezone);
	const searchStart = startOfDay(localAfter);
	for (let offset = 0; offset <= MAX_LOOKAHEAD_DAYS; offset += 1) {
		const localDate = addDays(searchStart, offset);
		if (!matchesRecurrenceDate(rule, localStart, localDate)) continue;
		const candidate = fromZonedTime(new Date(localDate.getFullYear(), localDate.getMonth(), localDate.getDate(), rule.hour, rule.minute), timezone);
		if (candidate.getTime() > after.getTime() && candidate.getTime() >= new Date(rule.startAt).getTime()) return candidate.toISOString();
	}
	return null;
}
function matchesRecurrenceDate(rule, localStart, localDate) {
	const interval = Math.max(1, rule.interval);
	if (rule.frequency === "daily") {
		const elapsedDays = differenceInCalendarDays(localDate, startOfDay(localStart));
		return elapsedDays >= 0 && elapsedDays % interval === 0;
	}
	if (rule.frequency === "weekly") {
		const elapsedWeeks = differenceInCalendarWeeks(localDate, localStart, { weekStartsOn: 1 });
		const weekdays = rule.byWeekday?.length ? rule.byWeekday : [localStart.getDay()];
		return elapsedWeeks >= 0 && elapsedWeeks % interval === 0 && weekdays.includes(localDate.getDay());
	}
	const elapsedMonths = differenceInCalendarMonths(localDate, localStart);
	if (elapsedMonths < 0 || elapsedMonths % interval !== 0) return false;
	if (rule.isLastDayOfMonth) return isSameDay(localDate, endOfMonth(localDate));
	return (rule.byMonthDay?.length ? rule.byMonthDay : [localStart.getDate()]).includes(localDate.getDate());
}
//#endregion
//#region electron/main/repositories/reminderRepository.ts
/**
* 提醒数据访问层。
* 实例状态更新使用条件更新，确保重复扫描或重启不会重复发送同一通知。
*/
var ReminderRepository = class {
	database;
	constructor(database) {
		this.database = database;
	}
	createOnce(input) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const ruleId = randomUUID();
		const instanceId = randomUUID();
		const notificationKey = randomUUID();
		this.database.transaction(() => {
			this.database.prepare(`INSERT INTO reminder_rules (id,item_id,kind,timezone,scheduled_at,status,source_text,next_trigger_at,created_at,updated_at) VALUES (?,?, 'once', ?, ?, 'active', ?, ?, ?, ?)`).run(ruleId, input.itemId, input.timezone, input.scheduledAt, input.sourceText ?? null, input.scheduledAt, now, now);
			this.database.prepare(`INSERT INTO reminder_instances (id,rule_id,item_id,trigger_at,status,notification_key,created_at,updated_at) VALUES (?,?,?,?,'scheduled',?,?,?)`).run(instanceId, ruleId, input.itemId, input.scheduledAt, notificationKey, now, now);
		})();
		return this.getRule(ruleId);
	}
	createRecurring(input) {
		const now = /* @__PURE__ */ new Date();
		const nowIso = now.toISOString();
		const ruleId = randomUUID();
		const recurrence = { ...input.recurrence };
		const nextTriggerAt = getNextRecurrenceAt(recurrence, input.timezone, /* @__PURE__ */ new Date(now.getTime() - 1));
		if (!nextTriggerAt) throw new Error("无法计算周期提醒的下一次触发时间。");
		this.database.transaction(() => {
			this.database.prepare(`INSERT INTO reminder_rules (
            id,item_id,kind,timezone,scheduled_at,recurrence_json,status,
            source_text,next_trigger_at,created_at,updated_at
          ) VALUES (?,?,'recurring',?,NULL,?,'active',?,?,?,?)`).run(ruleId, input.itemId, input.timezone, JSON.stringify(recurrence), input.sourceText ?? null, nextTriggerAt, nowIso, nowIso);
			this.insertRecurringInstance(ruleId, input.itemId, nextTriggerAt, nowIso);
		})();
		return this.requireRule(ruleId);
	}
	listAgenda(query) {
		return this.database.prepare(`
        SELECT reminder_instances.id, reminder_instances.rule_id, reminder_instances.item_id,
          reminder_instances.trigger_at, reminder_instances.status,
          reminder_rules.kind, items.title, items.content
        FROM reminder_instances
        INNER JOIN items ON items.id = reminder_instances.item_id
        INNER JOIN reminder_rules ON reminder_rules.id = reminder_instances.rule_id
        WHERE (
          reminder_instances.trigger_at >= ? AND reminder_instances.trigger_at < ?
          AND reminder_instances.status IN ('scheduled', 'fired')
        ) OR reminder_instances.status = 'missed'
        ORDER BY reminder_instances.trigger_at ASC
        LIMIT 100
      `).all(query.startAt, query.endAt).map((row) => ({
			id: String(row.id),
			ruleId: String(row.rule_id),
			itemId: String(row.item_id),
			title: String(row.title || row.content || "提醒事项"),
			triggerAt: String(row.trigger_at),
			status: row.status,
			recurring: row.kind === "recurring"
		}));
	}
	listRules(itemId) {
		return this.database.prepare(`SELECT * FROM reminder_rules
         WHERE item_id = ? AND status <> 'cancelled'
         ORDER BY created_at DESC`).all(itemId).map((row) => this.toRule(row));
	}
	updateRecurring(ruleId, action) {
		const current = this.requireRule(ruleId);
		if (current.kind !== "recurring" || !current.recurrence) throw new Error("该提醒不是可管理的周期规则。");
		if (current.status === "cancelled" && action !== "cancel") throw new Error("已停止的周期提醒不能恢复。");
		const now = /* @__PURE__ */ new Date();
		const nowIso = now.toISOString();
		this.database.transaction(() => {
			if (action === "pause" || action === "cancel") {
				const status = action === "pause" ? "paused" : "cancelled";
				this.database.prepare(`UPDATE reminder_rules
             SET status = ?, next_trigger_at = NULL, updated_at = ?
             WHERE id = ?`).run(status, nowIso, ruleId);
				this.database.prepare(`UPDATE reminder_instances
             SET status = 'cancelled', handled_at = ?, updated_at = ?
             WHERE rule_id = ? AND status = 'scheduled'`).run(nowIso, nowIso, ruleId);
				return;
			}
			const nextTriggerAt = getNextRecurrenceAt(current.recurrence, current.timezone, now);
			if (!nextTriggerAt) throw new Error("无法恢复该周期提醒。");
			this.database.prepare(`UPDATE reminder_rules
           SET status = 'active', next_trigger_at = ?, updated_at = ?
           WHERE id = ?`).run(nextTriggerAt, nowIso, ruleId);
			this.insertRecurringInstance(ruleId, current.itemId, nextTriggerAt, nowIso);
		})();
		return this.requireRule(ruleId);
	}
	ensureRecurringSchedules(nowIso) {
		const now = new Date(nowIso);
		const rules = this.database.prepare("SELECT * FROM reminder_rules WHERE kind = 'recurring' AND status = 'active'").all();
		for (const row of rules) {
			const rule = this.toRule(row);
			if (!rule.recurrence) continue;
			if (this.database.prepare(`SELECT 1 FROM reminder_instances
           WHERE rule_id = ? AND status = 'scheduled' AND trigger_at > ? LIMIT 1`).get(rule.id, nowIso)) continue;
			const nextTriggerAt = getNextRecurrenceAt(rule.recurrence, rule.timezone, now);
			if (!nextTriggerAt) continue;
			this.insertRecurringInstance(rule.id, rule.itemId, nextTriggerAt, nowIso);
			this.database.prepare("UPDATE reminder_rules SET next_trigger_at = ?, updated_at = ? WHERE id = ?").run(nextTriggerAt, nowIso, rule.id);
		}
	}
	getNextScheduled() {
		const row = this.database.prepare(`SELECT * FROM reminder_instances WHERE status = 'scheduled' ORDER BY trigger_at ASC LIMIT 1`).get();
		return row ? this.toInstance(row) : null;
	}
	claimDue(now) {
		const rows = this.database.prepare(`SELECT r.*, i.title, i.content
         FROM reminder_instances r
         INNER JOIN items i ON i.id = r.item_id
         WHERE r.status = 'scheduled' AND r.trigger_at <= ?`).all(now);
		const claim = this.database.prepare(`UPDATE reminder_instances
       SET status = 'fired', fired_at = ?, updated_at = ?
       WHERE id = ? AND status = 'scheduled'`);
		return rows.flatMap((row) => {
			if (!claim.run(now, now, row.id).changes) return [];
			const instance = this.toInstance(row);
			if (!instance.snoozedFromId) this.scheduleNextRecurringInstance(instance.ruleId, instance.triggerAt, now);
			return [{
				...instance,
				status: "fired",
				firedAt: now,
				title: String(row.title || row.content || "提醒事项")
			}];
		});
	}
	recoverMissed(now, policy) {
		const rows = this.database.prepare(`SELECT * FROM reminder_instances WHERE status = 'scheduled' AND trigger_at < ?`).all(now);
		const cutoff = Date.parse(now) - 1440 * 60 * 1e3;
		const markMissed = this.database.prepare(`UPDATE reminder_instances
       SET status = 'missed', updated_at = ?
       WHERE id = ? AND status = 'scheduled'`);
		const dismiss = this.database.prepare(`UPDATE reminder_instances
       SET status = 'dismissed', handled_at = ?, updated_at = ?
       WHERE id = ? AND status = 'scheduled'`);
		return this.database.transaction(() => rows.flatMap((row) => {
			if (!(policy === "all" || policy === "last-24-hours" && Date.parse(String(row.trigger_at)) >= cutoff)) {
				dismiss.run(now, now, row.id);
				return [];
			}
			return markMissed.run(now, row.id).changes ? [{
				...this.toInstance(row),
				status: "missed"
			}] : [];
		}))();
	}
	handle(instanceId, status) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		this.database.prepare(`UPDATE reminder_instances
         SET status = ?, handled_at = ?, updated_at = ?
         WHERE id = ? AND status = 'fired'`).run(status, now, now, instanceId);
	}
	snooze(instanceId, durationMinutes) {
		const source = this.database.prepare(`SELECT * FROM reminder_instances WHERE id = ? AND status = 'fired'`).get(instanceId);
		if (!source) return null;
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const triggerAt = new Date(Date.now() + durationMinutes * 60 * 1e3).toISOString();
		const id = randomUUID();
		this.database.transaction(() => {
			this.database.prepare(`UPDATE reminder_instances
           SET status = 'snoozed', handled_at = ?, updated_at = ?
           WHERE id = ? AND status = 'fired'`).run(now, now, instanceId);
			this.database.prepare(`INSERT INTO reminder_instances (
            id,rule_id,item_id,trigger_at,status,snoozed_from_id,
            notification_key,created_at,updated_at
          ) VALUES (?,?,?,?,'scheduled',?,?,?,?)`).run(id, source.rule_id, source.item_id, triggerAt, instanceId, randomUUID(), now, now);
		})();
		return this.getInstance(id);
	}
	scheduleNextRecurringInstance(ruleId, afterTriggerAt, nowIso) {
		const rule = this.getRule(ruleId);
		if (rule?.kind !== "recurring" || rule.status !== "active" || !rule.recurrence) return;
		const nextTriggerAt = getNextRecurrenceAt(rule.recurrence, rule.timezone, new Date(afterTriggerAt));
		if (!nextTriggerAt) return;
		this.insertRecurringInstance(rule.id, rule.itemId, nextTriggerAt, nowIso);
		this.database.prepare("UPDATE reminder_rules SET next_trigger_at = ?, updated_at = ? WHERE id = ?").run(nextTriggerAt, nowIso, rule.id);
	}
	insertRecurringInstance(ruleId, itemId, triggerAt, nowIso) {
		this.database.prepare(`INSERT INTO reminder_instances (
          id,rule_id,item_id,trigger_at,status,notification_key,created_at,updated_at
        ) VALUES (?,?,?,?,'scheduled',?,?,?)
        ON CONFLICT(notification_key) DO UPDATE SET
          status = 'scheduled',
          handled_at = NULL,
          updated_at = excluded.updated_at
        WHERE reminder_instances.status = 'cancelled'`).run(randomUUID(), ruleId, itemId, triggerAt, `${ruleId}:${triggerAt}`, nowIso, nowIso);
	}
	requireRule(id) {
		const rule = this.getRule(id);
		if (!rule) throw new Error("提醒规则不存在。");
		return rule;
	}
	getRule(id) {
		const row = this.database.prepare("SELECT * FROM reminder_rules WHERE id = ?").get(id);
		return row ? this.toRule(row) : null;
	}
	getInstance(id) {
		const row = this.database.prepare("SELECT * FROM reminder_instances WHERE id = ?").get(id);
		return row ? this.toInstance(row) : null;
	}
	toRule(row) {
		return {
			id: String(row.id),
			itemId: String(row.item_id),
			kind: row.kind,
			timezone: String(row.timezone),
			scheduledAt: row.scheduled_at,
			recurrence: parseRecurrence$1(row.recurrence_json),
			status: row.status,
			sourceText: row.source_text,
			nextTriggerAt: row.next_trigger_at,
			createdAt: String(row.created_at),
			updatedAt: String(row.updated_at)
		};
	}
	toInstance(row) {
		return {
			id: String(row.id),
			ruleId: String(row.rule_id),
			itemId: String(row.item_id),
			triggerAt: String(row.trigger_at),
			status: row.status,
			notificationKey: String(row.notification_key),
			firedAt: row.fired_at,
			handledAt: row.handled_at,
			snoozedFromId: row.snoozed_from_id
		};
	}
};
function parseRecurrence$1(value) {
	if (typeof value !== "string" || !value) return null;
	try {
		const parsed = JSON.parse(value);
		if (![
			"daily",
			"weekly",
			"monthly"
		].includes(parsed.frequency) || !Number.isInteger(parsed.interval) || !parsed.startAt) return null;
		return parsed;
	} catch {
		return null;
	}
}
//#endregion
//#region electron/main/repositories/settingRepository.ts
var SettingRepository = class {
	database;
	constructor(database) {
		this.database = database;
	}
	get(key) {
		const row = this.database.prepare("SELECT value_json FROM settings WHERE key = ?").get(key);
		if (!row) return void 0;
		try {
			return JSON.parse(row.value_json);
		} catch {
			return;
		}
	}
	set(key, value) {
		this.database.prepare(`
        INSERT INTO settings (key, value_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at
      `).run(key, JSON.stringify(value), (/* @__PURE__ */ new Date()).toISOString());
	}
};
//#endregion
//#region electron/main/repositories/stickyWindowRepository.ts
/**
* 桌面便签窗口状态数据访问层。
* 同一条目使用唯一状态记录，确保应用内最多恢复一个便签实例。
*/
var StickyWindowRepository = class {
	database;
	constructor(database) {
		this.database = database;
	}
	getByItemId(itemId) {
		const row = this.database.prepare("SELECT * FROM sticky_window_states WHERE item_id = ?").get(itemId);
		return row ? this.toState(row) : null;
	}
	listOpen() {
		return this.database.prepare("SELECT * FROM sticky_window_states WHERE is_open = 1 ORDER BY updated_at ASC").all().map((row) => this.toState(row));
	}
	save(state) {
		const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
		this.database.prepare(`
        INSERT INTO sticky_window_states (
          id, item_id, x, y, width, height, display_id, always_on_top, opacity,
          theme, is_minimal, is_open, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          x = excluded.x,
          y = excluded.y,
          width = excluded.width,
          height = excluded.height,
          display_id = excluded.display_id,
          always_on_top = excluded.always_on_top,
          opacity = excluded.opacity,
          theme = excluded.theme,
          is_minimal = excluded.is_minimal,
          is_open = excluded.is_open,
          updated_at = excluded.updated_at
      `).run(state.id, state.itemId, state.x, state.y, state.width, state.height, state.displayId, state.alwaysOnTop ? 1 : 0, state.opacity, state.theme, state.isMinimal ? 1 : 0, state.isOpen ? 1 : 0, updatedAt);
		return this.getByItemId(state.itemId);
	}
	createDefault(itemId) {
		return this.save({
			id: randomUUID(),
			itemId,
			x: null,
			y: null,
			width: 320,
			height: 260,
			displayId: null,
			alwaysOnTop: true,
			opacity: 1,
			theme: "yellow",
			isMinimal: false,
			isOpen: false
		});
	}
	toState(row) {
		return {
			id: row.id,
			itemId: row.item_id,
			x: row.x,
			y: row.y,
			width: row.width,
			height: row.height,
			displayId: row.display_id,
			alwaysOnTop: Boolean(row.always_on_top),
			opacity: row.opacity,
			theme: row.theme,
			isMinimal: Boolean(row.is_minimal),
			isOpen: Boolean(row.is_open),
			updatedAt: row.updated_at
		};
	}
};
//#endregion
//#region electron/main/reminders/reminderScheduler.ts
var ReminderScheduler = class {
	service;
	notify;
	getMissedReminderPolicy;
	logger;
	timer;
	constructor(service, notify, getMissedReminderPolicy, logger) {
		this.service = service;
		this.notify = notify;
		this.getMissedReminderPolicy = getMissedReminderPolicy;
		this.logger = logger;
	}
	start() {
		const recovered = this.service.recoverMissed((/* @__PURE__ */ new Date()).toISOString(), this.getMissedReminderPolicy());
		this.logger?.info("reminder.scheduler.started", { recoveredCount: recovered.length });
		this.scheduleNext();
	}
	stop() {
		if (this.timer) clearTimeout(this.timer);
		this.timer = void 0;
	}
	rescan() {
		this.stop();
		this.scheduleNext();
	}
	scheduleNext() {
		const next = this.service.getNextScheduled();
		const delay = next ? Math.min(Math.max(new Date(next.triggerAt).getTime() - Date.now(), 0), 3600 * 1e3) : 60 * 1e3;
		this.timer = setTimeout(() => this.fireDue(), delay);
	}
	fireDue() {
		try {
			for (const reminder of this.service.claimDue((/* @__PURE__ */ new Date()).toISOString())) {
				this.notify(reminder.title, reminder.id);
				this.logger?.info("reminder.notification.triggered", {
					instanceId: reminder.id,
					ruleId: reminder.ruleId,
					triggerAt: reminder.triggerAt
				});
			}
		} catch (error) {
			this.logger?.error("reminder.scheduler.failed", error);
		} finally {
			this.scheduleNext();
		}
	}
};
//#endregion
//#region electron/main/services/applicationSettingsService.ts
/**
* 类型化应用设置服务。
* 负责设置默认值、持久化与全局快捷键注册，其他模块不直接使用设置键。
*/
var SETTING_KEYS = {
	application: "application",
	mainWindow: "main-window",
	quickCaptureDraft: "quick-capture-draft",
	closeToTrayHintShown: "close-to-tray-hint-shown"
};
var EMPTY_CAPTURE_DRAFT = {
	content: "",
	type: "note",
	categoryId: null,
	tagIds: []
};
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
var ApplicationSettingsService = class {
	repository;
	defaultShortcut;
	toggleQuickCapture;
	logger;
	confirmBeforeCloseByDefault;
	activeShortcut = "";
	shortcutStatus;
	constructor(repository, defaultShortcut, toggleQuickCapture, logger, confirmBeforeCloseByDefault = true) {
		this.repository = repository;
		this.defaultShortcut = defaultShortcut;
		this.toggleQuickCapture = toggleQuickCapture;
		this.logger = logger;
		this.confirmBeforeCloseByDefault = confirmBeforeCloseByDefault;
		this.shortcutStatus = {
			accelerator: defaultShortcut,
			registered: false,
			errorMessage: ""
		};
	}
	initializeShortcut() {
		this.registerShortcut(this.getApplicationSettings().quickCaptureShortcut);
	}
	dispose() {
		if (this.activeShortcut) globalShortcut.unregister(this.activeShortcut);
		this.activeShortcut = "";
	}
	getApplicationSettings() {
		const stored = this.repository.get(SETTING_KEYS.application);
		const defaults = {
			theme: "system",
			quickCaptureShortcut: this.defaultShortcut,
			closeBehavior: "tray",
			confirmBeforeClose: this.confirmBeforeCloseByDefault,
			notificationSound: true,
			missedReminderPolicy: "last-24-hours",
			automaticBackupEnabled: false,
			automaticBackupFrequency: null,
			automaticBackupRetention: null
		};
		if (!isRecord(stored)) return defaults;
		return {
			theme: stored.theme === "system" || stored.theme === "light" || stored.theme === "dark" ? stored.theme : defaults.theme,
			quickCaptureShortcut: typeof stored.quickCaptureShortcut === "string" && stored.quickCaptureShortcut.trim() ? stored.quickCaptureShortcut : defaults.quickCaptureShortcut,
			closeBehavior: stored.closeBehavior === "tray" || stored.closeBehavior === "quit" ? stored.closeBehavior : defaults.closeBehavior,
			confirmBeforeClose: typeof stored.confirmBeforeClose === "boolean" ? stored.confirmBeforeClose : defaults.confirmBeforeClose,
			notificationSound: typeof stored.notificationSound === "boolean" ? stored.notificationSound : defaults.notificationSound,
			missedReminderPolicy: stored.missedReminderPolicy === "last-24-hours" || stored.missedReminderPolicy === "all" || stored.missedReminderPolicy === "ignore" ? stored.missedReminderPolicy : defaults.missedReminderPolicy,
			automaticBackupEnabled: typeof stored.automaticBackupEnabled === "boolean" ? stored.automaticBackupEnabled : defaults.automaticBackupEnabled,
			automaticBackupFrequency: stored.automaticBackupFrequency === "daily" || stored.automaticBackupFrequency === "weekly" || stored.automaticBackupFrequency === "monthly" ? stored.automaticBackupFrequency : defaults.automaticBackupFrequency,
			automaticBackupRetention: Number.isInteger(stored.automaticBackupRetention) && Number(stored.automaticBackupRetention) >= 1 && Number(stored.automaticBackupRetention) <= 100 ? Number(stored.automaticBackupRetention) : defaults.automaticBackupRetention
		};
	}
	updateApplicationSettings(input) {
		const current = this.getApplicationSettings();
		const requestedShortcut = input.quickCaptureShortcut?.trim();
		const nextSettings = {
			...current,
			...input
		};
		if (nextSettings.automaticBackupEnabled && (!nextSettings.automaticBackupFrequency || !nextSettings.automaticBackupRetention)) throw new Error("启用自动备份前必须配置频率与保留份数。");
		if (requestedShortcut) {
			if (requestedShortcut !== current.quickCaptureShortcut || !this.shortcutStatus.registered) nextSettings.quickCaptureShortcut = this.registerShortcut(requestedShortcut) ? requestedShortcut : current.quickCaptureShortcut;
		}
		this.repository.set(SETTING_KEYS.application, nextSettings);
		return nextSettings;
	}
	getShortcutStatus() {
		return { ...this.shortcutStatus };
	}
	getMainWindowState() {
		const stored = this.repository.get(SETTING_KEYS.mainWindow);
		if (!isRecord(stored) || !Number.isInteger(stored.x) || !Number.isInteger(stored.y) || !Number.isInteger(stored.width) || !Number.isInteger(stored.height) || typeof stored.isMaximized !== "boolean") return null;
		return stored;
	}
	saveMainWindowState(state) {
		this.repository.set(SETTING_KEYS.mainWindow, state);
	}
	getQuickCaptureDraft() {
		const stored = this.repository.get(SETTING_KEYS.quickCaptureDraft);
		if (!isRecord(stored)) return { ...EMPTY_CAPTURE_DRAFT };
		return {
			content: typeof stored.content === "string" ? stored.content : "",
			type: stored.type === "todo" ? "todo" : "note",
			categoryId: typeof stored.categoryId === "string" ? stored.categoryId : null,
			tagIds: Array.isArray(stored.tagIds) ? stored.tagIds.filter((tagId) => typeof tagId === "string") : []
		};
	}
	saveQuickCaptureDraft(draft) {
		this.repository.set(SETTING_KEYS.quickCaptureDraft, draft);
	}
	hasShownCloseToTrayHint() {
		return this.repository.get(SETTING_KEYS.closeToTrayHintShown) === true;
	}
	markCloseToTrayHintShown() {
		this.repository.set(SETTING_KEYS.closeToTrayHintShown, true);
	}
	registerShortcut(accelerator) {
		if (accelerator === this.activeShortcut && globalShortcut.isRegistered(accelerator)) {
			this.shortcutStatus = {
				accelerator,
				registered: true,
				errorMessage: ""
			};
			this.logger?.info("shortcut.registration.completed", {
				accelerator,
				reused: true
			});
			return true;
		}
		try {
			if (!globalShortcut.register(accelerator, this.toggleQuickCapture)) {
				this.shortcutStatus = {
					accelerator,
					registered: false,
					errorMessage: "快捷键已被其他应用占用，请更换后重试。"
				};
				this.logger?.warn("shortcut.registration.conflict", { accelerator });
				return false;
			}
			if (this.activeShortcut) globalShortcut.unregister(this.activeShortcut);
			this.activeShortcut = accelerator;
			this.shortcutStatus = {
				accelerator,
				registered: true,
				errorMessage: ""
			};
			this.logger?.info("shortcut.registration.completed", {
				accelerator,
				reused: false
			});
			return true;
		} catch (error) {
			this.shortcutStatus = {
				accelerator,
				registered: false,
				errorMessage: "快捷键格式无效，请使用 Control、Alt、Shift 与字母或功能键组合。"
			};
			this.logger?.error("shortcut.registration.failed", error, { accelerator });
			return false;
		}
	}
};
//#endregion
//#region electron/main/services/itemService.ts
var ItemService = class {
	repository;
	constructor(repository) {
		this.repository = repository;
	}
	list(query) {
		return this.repository.list(query);
	}
	get(id) {
		return this.repository.get(id);
	}
	create(input) {
		return this.repository.create(input);
	}
	update(id, input) {
		return this.repository.update(id, input);
	}
	remove(id) {
		this.repository.softDelete(id);
	}
	restore(id) {
		return this.repository.restore(id);
	}
	listCategories() {
		return this.repository.listCategories();
	}
	createCategory(input) {
		return this.repository.createCategory(input);
	}
	listTags() {
		return this.repository.listTags();
	}
	createTag(input) {
		return this.repository.createTag(input);
	}
};
//#endregion
//#region electron/main/reminders/chineseReminderParser.ts
/**
* 本地中文提醒解析器。
* 解析结果仅为候选，不读取系统时间、数据库或 UI，调用方必须注入基准时间与时区。
*/
var WEEKDAY_MAP = {
	一: 1,
	二: 2,
	三: 3,
	四: 4,
	五: 5,
	六: 6,
	日: 0,
	天: 0
};
var NUMBER_MAP = {
	一: 1,
	二: 2,
	两: 2,
	三: 3,
	四: 4,
	五: 5,
	六: 6,
	七: 7,
	八: 8,
	九: 9,
	十: 10
};
function parseNumberToken(value) {
	if (!value) return 0;
	if (/^\d+$/.test(value)) return Number(value);
	if (NUMBER_MAP[value] !== void 0) return NUMBER_MAP[value];
	const parts = value.split("十");
	if (parts.length !== 2) return NaN;
	const tens = parts[0] ? NUMBER_MAP[parts[0]] : 1;
	const units = parts[1] ? NUMBER_MAP[parts[1]] : 0;
	if (tens === void 0 || units === void 0) return NaN;
	return tens * 10 + units;
}
function parseChineseReminder(text, now, timezone) {
	const normalized = text.replace(/[：]/g, ":").replace(/\s+/g, " ").trim();
	const matchedText = [];
	const warnings = [];
	const alternatives = [];
	const localNow = toZonedTime(now, timezone);
	const relative = parseRelativeDuration(normalized);
	const intentMatched = /(提醒我|提醒一下|记得|别忘了|到时候叫我)/.test(normalized);
	const recurrence = parseRecurrence(normalized, localNow, timezone);
	const dateResult = relative ? void 0 : parseDate(normalized, localNow, timezone, warnings);
	const timeResult = relative ? void 0 : parseTime(normalized, localNow, timezone, alternatives);
	if (relative) {
		matchedText.push(relative.matched);
		const scheduledAt = addMinutes(now, relative.minutes).toISOString();
		return buildResult(true, extractTitle(normalized, [relative.matched]), timezone, scheduledAt, void 0, "high", matchedText, warnings, alternatives);
	}
	if (dateResult?.matched) matchedText.push(dateResult.matched);
	if (timeResult?.matched) matchedText.push(timeResult.matched);
	if (recurrence?.matched) matchedText.push(recurrence.matched);
	if (intentMatched) matchedText.push(normalized.match(/提醒我|提醒一下|记得|别忘了|到时候叫我/)?.[0] ?? "");
	if (!Boolean(dateResult || timeResult || recurrence)) return buildResult(false, normalized, timezone, void 0, void 0, "low", [], [], []);
	const title = extractTitle(normalized, matchedText);
	if (!timeResult && !recurrence) warnings.push("未识别具体时间，请在确认面板中选择时间。");
	if (dateResult?.invalid) warnings.push("日期无效，请修改后再创建提醒。");
	let scheduledAt;
	if (dateResult?.date && timeResult?.time && !dateResult.invalid) {
		scheduledAt = toUtc(dateResult.date, timeResult.time.hour, timeResult.time.minute, timezone);
		if (new Date(scheduledAt).getTime() <= now.getTime()) warnings.push("解析结果已在过去，请确认日期和时间。");
	} else if (!dateResult?.date && timeResult?.time && !timeResult.ambiguous) {
		const candidate = new Date(localNow.getFullYear(), localNow.getMonth(), localNow.getDate(), timeResult.time.hour, timeResult.time.minute);
		const next = candidate.getTime() <= localNow.getTime() ? addDays(candidate, 1) : candidate;
		if (next !== candidate) warnings.push("今天该时间已过，已选择明天。");
		scheduledAt = toUtc(next, next.getHours(), next.getMinutes(), timezone);
	}
	if (recurrence?.rule) {
		const nextTriggerAt = getNextRecurrenceAt(recurrence.rule, timezone, /* @__PURE__ */ new Date(now.getTime() - 1));
		if (nextTriggerAt) recurrence.rule.startAt = nextTriggerAt;
		scheduledAt = nextTriggerAt ?? recurrence.rule.startAt;
		return buildResult(true, title, timezone, scheduledAt, recurrence.rule, warnings.length ? "medium" : "high", matchedText, warnings, alternatives);
	}
	if (timeResult?.ambiguous) warnings.push("未指定上午或下午，请选择候选时间。");
	const confidence = alternatives.length || warnings.length ? "low" : scheduledAt ? "high" : "medium";
	return buildResult(true, title, timezone, scheduledAt, void 0, confidence, matchedText, warnings, alternatives);
}
function parseRelativeDuration(text) {
	if (/半小时后/.test(text)) return {
		minutes: 30,
		matched: "半小时后"
	};
	if (/一刻钟后/.test(text)) return {
		minutes: 15,
		matched: "一刻钟后"
	};
	const match = text.match(/(\d+|[一二两三四五六七八九十])\s*(分钟|小时|天)后/);
	if (!match) return void 0;
	return {
		minutes: (/^\d+$/.test(match[1]) ? Number(match[1]) : NUMBER_MAP[match[1]]) * (match[2] === "分钟" ? 1 : match[2] === "小时" ? 60 : 1440),
		matched: match[0]
	};
}
function parseDate(text, now, timezone, warnings) {
	const year = now.getFullYear();
	const month = now.getMonth();
	const day = now.getDate();
	const relative = text.match(/大后天|后天|明天|今天/);
	if (relative) {
		const offset = relative[0] === "今天" ? 0 : relative[0] === "明天" ? 1 : relative[0] === "后天" ? 2 : 3;
		return {
			date: addDays(new Date(year, month, day), offset),
			matched: relative[0],
			invalid: false
		};
	}
	const absolute = text.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/);
	if (absolute) {
		const target = new Date(Number(absolute[1] ?? year), Number(absolute[2]) - 1, Number(absolute[3]));
		const invalid = !isValid(target) || target.getMonth() !== Number(absolute[2]) - 1 || target.getDate() !== Number(absolute[3]);
		if (!absolute[1] && target.getTime() < new Date(year, month, day).getTime()) {
			target.setFullYear(year + 1);
			warnings.push("日期已过，已选择下一年。");
		}
		return {
			date: target,
			matched: absolute[0],
			invalid
		};
	}
	const weekday = text.match(/(下周|本周|这周|星期|周)([一二三四五六日天])/);
	if (weekday) {
		let offset = (WEEKDAY_MAP[weekday[2]] - now.getDay() + 7) % 7;
		if (weekday[1] === "下周") offset += 7;
		if ((weekday[1] === "本周" || weekday[1] === "这周") && offset === 0) warnings.push("该日期可能指今天，请结合时间确认。");
		return {
			date: addDays(new Date(year, month, day), offset),
			matched: weekday[0],
			invalid: false
		};
	}
}
function parseTime(text, now, timezone, alternatives) {
	const match = text.match(/(早上|早晨|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2}|[一二两三四五六七八九十]{1,3})(?:点|:)(?:(半|一刻|三刻)|(\d{1,2}|[一二两三四五六七八九十]{1,3}))?(?:分)?/);
	if (!match) return void 0;
	const period = match[1];
	let hour = parseNumberToken(match[2]);
	const minute = match[3] === "半" ? 30 : match[3] === "一刻" ? 15 : match[3] === "三刻" ? 45 : parseNumberToken(match[4]);
	if (hour > 23 || minute > 59) return {
		matched: match[0],
		time: {
			hour,
			minute
		},
		ambiguous: false
	};
	if (!period && hour <= 12) {
		const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		alternatives.push({
			label: `上午 ${hour}:${String(minute).padStart(2, "0")}`,
			scheduledAt: toUtc(today, hour % 12, minute, timezone)
		});
		alternatives.push({
			label: `下午 ${hour}:${String(minute).padStart(2, "0")}`,
			scheduledAt: toUtc(today, hour === 12 ? 12 : hour + 12, minute, timezone)
		});
		return {
			matched: match[0],
			time: {
				hour,
				minute
			},
			ambiguous: true
		};
	}
	if (period === "下午" || period === "晚上") hour = hour === 12 ? 12 : hour + 12;
	if (period === "中午" && hour < 11) hour += 12;
	return {
		matched: match[0],
		time: {
			hour,
			minute
		},
		ambiguous: false
	};
}
function parseRecurrence(text, now, timezone) {
	const time = parseTime(text, now, timezone, [])?.time ?? {
		hour: 9,
		minute: 0
	};
	const startAt = toUtc(new Date(now.getFullYear(), now.getMonth(), now.getDate()), time.hour, time.minute, timezone);
	if (/每天/.test(text)) return {
		matched: "每天",
		rule: {
			frequency: "daily",
			interval: 1,
			hour: time.hour,
			minute: time.minute,
			startAt
		}
	};
	if (/每个工作日/.test(text)) return {
		matched: "每个工作日",
		rule: {
			frequency: "weekly",
			interval: 1,
			byWeekday: [
				1,
				2,
				3,
				4,
				5
			],
			hour: time.hour,
			minute: time.minute,
			startAt
		}
	};
	const weekly = text.match(/每周((?:周?[一二三四五六日天][、和]?)+)/);
	if (weekly) return {
		matched: weekly[0],
		rule: {
			frequency: "weekly",
			interval: 1,
			byWeekday: [...weekly[1]].filter((value) => WEEKDAY_MAP[value] !== void 0).map((value) => WEEKDAY_MAP[value]),
			hour: time.hour,
			minute: time.minute,
			startAt
		}
	};
	if (/每月最后一天/.test(text)) return {
		matched: "每月最后一天",
		rule: {
			frequency: "monthly",
			interval: 1,
			isLastDayOfMonth: true,
			hour: time.hour,
			minute: time.minute,
			startAt
		}
	};
	const monthly = text.match(/每月(0?[1-9]|[12]\d|3[01])号/);
	if (monthly) return {
		matched: monthly[0],
		rule: {
			frequency: "monthly",
			interval: 1,
			byMonthDay: [Number(monthly[1])],
			hour: time.hour,
			minute: time.minute,
			startAt
		}
	};
}
function extractTitle(text, matchedText) {
	const removable = [
		...matchedText,
		"提醒我",
		"提醒一下",
		"记得",
		"别忘了",
		"到时候叫我"
	].filter(Boolean);
	removable.sort((left, right) => right.length - left.length);
	return removable.reduce((value, part) => value.replace(part, ""), text).replace(/[，。,.！!]/g, "").trim() || text;
}
function toUtc(date, hour, minute, timezone) {
	return fromZonedTime(new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute), timezone).toISOString();
}
function buildResult(matched, title, timezone, scheduledAt, recurrence, confidence, matchedText, warnings, alternatives) {
	return {
		matched,
		title,
		scheduledAt,
		timezone,
		recurrence,
		confidence,
		matchedText: matchedText.filter(Boolean),
		warnings,
		alternatives
	};
}
//#endregion
//#region electron/main/services/reminderService.ts
var ReminderService = class {
	repository;
	constructor(repository) {
		this.repository = repository;
	}
	parse(input) {
		return parseChineseReminder(input.text, /* @__PURE__ */ new Date(), input.timezone);
	}
	create(input) {
		return input.recurrence ? this.repository.createRecurring({
			...input,
			recurrence: input.recurrence
		}) : this.repository.createOnce(input);
	}
	listAgenda(query) {
		return this.repository.listAgenda(query);
	}
	claimDue(now) {
		return this.repository.claimDue(now);
	}
	recoverMissed(now, policy) {
		this.repository.ensureRecurringSchedules(now);
		return this.repository.recoverMissed(now, policy);
	}
	getNextScheduled() {
		return this.repository.getNextScheduled();
	}
	complete(instanceId) {
		this.repository.handle(instanceId, "completed");
	}
	dismiss(instanceId) {
		this.repository.handle(instanceId, "dismissed");
	}
	snooze(instanceId, minutes) {
		return this.repository.snooze(instanceId, minutes);
	}
	listRules(itemId) {
		return this.repository.listRules(itemId);
	}
	updateRecurring(ruleId, action) {
		return this.repository.updateRecurring(ruleId, action);
	}
};
//#endregion
//#region electron/main/services/stickyWindowService.ts
var StickyWindowService = class {
	repository;
	constructor(repository) {
		this.repository = repository;
	}
	get(itemId) {
		return this.repository.getByItemId(itemId) ?? this.repository.createDefault(itemId);
	}
	listOpen() {
		return this.repository.listOpen();
	}
	updateAppearance(itemId, input) {
		const current = this.get(itemId);
		return this.repository.save({
			...current,
			...input
		});
	}
	saveWindowState(itemId, input) {
		const current = this.get(itemId);
		return this.repository.save({
			...current,
			...input
		});
	}
};
//#endregion
//#region electron/main/app/icon.ts
/**
* 应用图标路径解析。
* 开发环境从 public 目录读取，打包后从渲染产物目录读取。
*/
var __filename$1 = fileURLToPath(import.meta.url);
var __dirname$1 = path.dirname(__filename$1);
function resolvePublicAssetPath(fileName) {
	const packagedAssetPath = path.join(__dirname$1, "../dist", fileName);
	if (existsSync(packagedAssetPath)) return packagedAssetPath;
	return path.join(__dirname$1, "../public", fileName);
}
/** 返回开发与打包环境均可访问的应用图标路径。 */
function resolveApplicationIconPath() {
	return resolvePublicAssetPath("tray-icon.ico");
}
/** macOS 菜单栏使用透明模板图标，其他平台沿用彩色应用图标。 */
function resolveTrayIconPath() {
	return resolvePublicAssetPath(process.platform === "darwin" ? "tray-iconTemplate.png" : "tray-icon.ico");
}
//#endregion
//#region electron/main/windows/windowManager.ts
/**
* 主窗口与辅助窗口管理。
* 所有窗口都通过该模块创建，确保导航限制、安全参数与状态恢复保持一致。
*/
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var rendererEntry = path.join(__dirname, "../dist/index.html");
function intersectsVisibleArea(bounds, workArea) {
	const intersectionWidth = Math.max(0, Math.min(bounds.x + bounds.width, workArea.x + workArea.width) - Math.max(bounds.x, workArea.x));
	const intersectionHeight = Math.max(0, Math.min(bounds.y + bounds.height, workArea.y + workArea.height) - Math.max(bounds.y, workArea.y));
	return intersectionWidth >= 80 && intersectionHeight >= 60;
}
var WindowManager = class {
	settingsService;
	stickyWindowService;
	quitApplication;
	mainWindow;
	quickCaptureWindow;
	stickyWindows = /* @__PURE__ */ new Map();
	stickySaveTimers = /* @__PURE__ */ new Map();
	mainWindowSaveTimer;
	isCloseConfirmationPending = false;
	isQuitting = false;
	constructor(settingsService, stickyWindowService, quitApplication) {
		this.settingsService = settingsService;
		this.stickyWindowService = stickyWindowService;
		this.quitApplication = quitApplication;
	}
	registerDisplayListeners() {
		screen.on("display-removed", this.handleDisplayChange);
		screen.on("display-metrics-changed", this.handleDisplayChange);
	}
	createMainWindow() {
		const savedState = this.settingsService.getMainWindowState();
		const defaultBounds = {
			x: 0,
			y: 0,
			width: 1200,
			height: 760
		};
		const restoredBounds = this.ensureVisibleBounds(savedState ? {
			x: savedState.x,
			y: savedState.y,
			width: savedState.width,
			height: savedState.height
		} : defaultBounds, defaultBounds);
		this.mainWindow = this.createWindow({
			...restoredBounds,
			minWidth: 960,
			minHeight: 640
		}, true);
		this.loadRenderer(this.mainWindow);
		if (savedState?.isMaximized) this.mainWindow.once("ready-to-show", () => this.mainWindow?.maximize());
		this.mainWindow.on("move", this.scheduleMainWindowStateSave);
		this.mainWindow.on("resize", this.scheduleMainWindowStateSave);
		this.mainWindow.on("close", (event) => {
			this.saveMainWindowState();
			if (this.isQuitting) return;
			event.preventDefault();
			const settings = this.settingsService.getApplicationSettings();
			if (!settings.confirmBeforeClose) {
				this.applyMainWindowCloseBehavior(settings.closeBehavior);
				return;
			}
			if (this.isCloseConfirmationPending) return;
			this.isCloseConfirmationPending = true;
			this.mainWindow?.webContents.send(IPC_CHANNELS.windowCloseRequested, settings.closeBehavior);
		});
		this.mainWindow.on("closed", () => {
			this.mainWindow = void 0;
		});
		return this.mainWindow;
	}
	showMainWindow() {
		if (process.platform === "darwin") app.show();
		if (!this.mainWindow) return this.createMainWindow();
		if (this.mainWindow.isMinimized()) this.mainWindow.restore();
		this.mainWindow.show();
		this.mainWindow.focus();
		return this.mainWindow;
	}
	dispatchApplicationMenuAction(action) {
		const mainWindow = this.showMainWindow();
		const dispatch = () => {
			if (!mainWindow.isDestroyed()) mainWindow.webContents.send(IPC_CHANNELS.applicationMenuAction, action);
		};
		if (mainWindow.webContents.isLoading()) {
			mainWindow.webContents.once("did-finish-load", dispatch);
			return;
		}
		dispatch();
	}
	async controlMainWindow(action) {
		const targetWindow = this.mainWindow;
		if (!targetWindow) return;
		if (action === "minimize") targetWindow.minimize();
		if (action === "close") targetWindow.close();
		if (action === "toggle-maximize") {
			if (targetWindow.isMaximized()) targetWindow.unmaximize();
			else targetWindow.maximize();
			return targetWindow.isMaximized();
		}
	}
	resolveMainWindowClose(action) {
		if (!this.isCloseConfirmationPending) return;
		this.isCloseConfirmationPending = false;
		if (action === "cancel") return;
		this.applyMainWindowCloseBehavior(action);
	}
	openQuickCapture() {
		if (process.platform === "darwin") app.show();
		if (this.quickCaptureWindow) {
			this.quickCaptureWindow.show();
			this.quickCaptureWindow.focus();
			return;
		}
		this.quickCaptureWindow = this.createWindow({
			width: 620,
			height: 300,
			minWidth: 560,
			minHeight: 180,
			maxHeight: 440,
			alwaysOnTop: true,
			skipTaskbar: true
		});
		this.loadRenderer(this.quickCaptureWindow, { window: "quick-capture" });
		this.quickCaptureWindow.on("closed", () => {
			this.quickCaptureWindow = void 0;
		});
	}
	toggleQuickCapture() {
		if (this.quickCaptureWindow?.isVisible()) {
			this.quickCaptureWindow.hide();
			return;
		}
		this.openQuickCapture();
	}
	hideQuickCapture() {
		this.quickCaptureWindow?.hide();
	}
	openSticky(itemId) {
		const existingWindow = this.stickyWindows.get(itemId);
		if (existingWindow) {
			existingWindow.show();
			existingWindow.focus();
			return;
		}
		const state = this.stickyWindowService.get(itemId);
		const restoredBounds = this.ensureVisibleBounds({
			x: state.x ?? 0,
			y: state.y ?? 0,
			width: state.width,
			height: state.height
		}, {
			x: 0,
			y: 0,
			width: 320,
			height: 260
		}, state.x !== null && state.y !== null);
		const stickyWindow = this.createWindow({
			...restoredBounds,
			minWidth: 220,
			minHeight: 140,
			alwaysOnTop: state.alwaysOnTop,
			opacity: state.opacity,
			skipTaskbar: false
		});
		this.stickyWindows.set(itemId, stickyWindow);
		this.loadRenderer(stickyWindow, {
			window: "sticky",
			itemId
		});
		this.saveStickyWindowState(itemId, stickyWindow, true);
		stickyWindow.on("move", () => this.scheduleStickyWindowStateSave(itemId, stickyWindow));
		stickyWindow.on("resize", () => this.scheduleStickyWindowStateSave(itemId, stickyWindow));
		stickyWindow.on("close", () => {
			this.saveStickyWindowState(itemId, stickyWindow, this.isQuitting);
		});
		stickyWindow.on("closed", () => {
			const timer = this.stickySaveTimers.get(itemId);
			if (timer) clearTimeout(timer);
			this.stickySaveTimers.delete(itemId);
			if (this.stickyWindows.get(itemId) === stickyWindow) this.stickyWindows.delete(itemId);
		});
	}
	restoreStickyWindows() {
		this.stickyWindowService.listOpen().forEach((state) => this.openSticky(state.itemId));
	}
	closeSticky(itemId) {
		this.stickyWindows.get(itemId)?.close();
	}
	updateStickyState(itemId, input) {
		const stickyWindow = this.stickyWindows.get(itemId);
		if (stickyWindow && input.alwaysOnTop !== void 0) stickyWindow.setAlwaysOnTop(input.alwaysOnTop);
		if (stickyWindow && input.opacity !== void 0) stickyWindow.setOpacity(input.opacity);
		return this.stickyWindowService.updateAppearance(itemId, input);
	}
	broadcastItemChanged(item, excludedWebContentsId) {
		this.broadcast(IPC_CHANNELS.itemChanged, item, excludedWebContentsId);
	}
	broadcastItemRemoved(itemId, excludedWebContentsId) {
		this.broadcast(IPC_CHANNELS.itemRemoved, itemId, excludedWebContentsId);
	}
	broadcastSettingsChanged(snapshot) {
		this.broadcast(IPC_CHANNELS.applicationSettingsChanged, snapshot);
	}
	synchronizeAfterDataRestore(snapshot) {
		for (const timer of this.stickySaveTimers.values()) clearTimeout(timer);
		this.stickySaveTimers.clear();
		for (const stickyWindow of this.stickyWindows.values()) if (!stickyWindow.isDestroyed()) stickyWindow.destroy();
		this.stickyWindows.clear();
		this.broadcastSettingsChanged(snapshot);
		this.broadcast(IPC_CHANNELS.applicationDataRestored, null);
		this.restoreStickyWindows();
	}
	setQuitting() {
		this.isQuitting = true;
		this.saveMainWindowState();
		for (const [itemId, stickyWindow] of this.stickyWindows) this.saveStickyWindowState(itemId, stickyWindow, true);
	}
	dispose() {
		screen.removeListener("display-removed", this.handleDisplayChange);
		screen.removeListener("display-metrics-changed", this.handleDisplayChange);
		if (this.mainWindowSaveTimer) clearTimeout(this.mainWindowSaveTimer);
		for (const timer of this.stickySaveTimers.values()) clearTimeout(timer);
		this.stickySaveTimers.clear();
	}
	scheduleMainWindowStateSave = () => {
		if (this.mainWindowSaveTimer) clearTimeout(this.mainWindowSaveTimer);
		this.mainWindowSaveTimer = setTimeout(() => this.saveMainWindowState(), 300);
	};
	applyMainWindowCloseBehavior(behavior) {
		if (behavior === "quit") {
			this.quitApplication();
			return;
		}
		this.mainWindow?.hide();
	}
	saveMainWindowState() {
		const mainWindow = this.mainWindow;
		if (!mainWindow || mainWindow.isDestroyed()) return;
		const bounds = mainWindow.isMaximized() ? mainWindow.getNormalBounds() : mainWindow.getBounds();
		this.settingsService.saveMainWindowState({
			...bounds,
			isMaximized: mainWindow.isMaximized()
		});
	}
	scheduleStickyWindowStateSave(itemId, stickyWindow) {
		const activeTimer = this.stickySaveTimers.get(itemId);
		if (activeTimer) clearTimeout(activeTimer);
		this.stickySaveTimers.set(itemId, setTimeout(() => this.saveStickyWindowState(itemId, stickyWindow, true), 250));
	}
	saveStickyWindowState(itemId, stickyWindow, isOpen) {
		if (stickyWindow.isDestroyed()) return;
		const bounds = stickyWindow.getBounds();
		const display = screen.getDisplayMatching(bounds);
		this.stickyWindowService.saveWindowState(itemId, {
			...bounds,
			displayId: String(display.id),
			alwaysOnTop: stickyWindow.isAlwaysOnTop(),
			opacity: stickyWindow.getOpacity(),
			isOpen
		});
	}
	handleDisplayChange = () => {
		for (const [itemId, stickyWindow] of this.stickyWindows) {
			const currentBounds = stickyWindow.getBounds();
			const nextBounds = this.ensureVisibleBounds(currentBounds, {
				x: 0,
				y: 0,
				width: 320,
				height: 260
			});
			if (nextBounds.x !== currentBounds.x || nextBounds.y !== currentBounds.y || nextBounds.width !== currentBounds.width || nextBounds.height !== currentBounds.height) {
				stickyWindow.setBounds(nextBounds);
				this.saveStickyWindowState(itemId, stickyWindow, true);
			}
		}
	};
	ensureVisibleBounds(requestedBounds, fallbackSize, useRequestedPosition = true) {
		const displays = screen.getAllDisplays();
		if (useRequestedPosition && displays.some((display) => intersectsVisibleArea(requestedBounds, display.workArea))) return requestedBounds;
		const workArea = screen.getPrimaryDisplay().workArea;
		const width = Math.min(fallbackSize.width, workArea.width);
		const height = Math.min(fallbackSize.height, workArea.height);
		return {
			x: Math.round(workArea.x + (workArea.width - width) / 2),
			y: Math.round(workArea.y + (workArea.height - height) / 2),
			width,
			height
		};
	}
	broadcast(channel, payload, excludedWebContentsId) {
		BrowserWindow.getAllWindows().forEach((window) => {
			if (!window.isDestroyed() && window.webContents.id !== excludedWebContentsId) window.webContents.send(channel, payload);
		});
	}
	createWindow(options, useNativeMacOSTitleBar = false) {
		const platformWindowOptions = process.platform === "darwin" && useNativeMacOSTitleBar ? {
			frame: true,
			titleBarStyle: "hiddenInset",
			trafficLightPosition: {
				x: 18,
				y: 19
			}
		} : { frame: false };
		const window = new BrowserWindow({
			...options,
			...platformWindowOptions,
			show: false,
			backgroundColor: "#f7f9fd",
			icon: resolveApplicationIconPath(),
			webPreferences: {
				preload: path.join(__dirname, "preload.cjs"),
				nodeIntegration: false,
				contextIsolation: true,
				sandbox: true
			}
		});
		window.once("ready-to-show", () => window.show());
		window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
		window.webContents.on("will-navigate", (event, url) => {
			if (url !== window.webContents.getURL()) event.preventDefault();
		});
		return window;
	}
	loadRenderer(window, query = {}) {
		const devServerUrl = process.env.VITE_DEV_SERVER_URL;
		if (devServerUrl) {
			const url = new URL(devServerUrl);
			Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value));
			return window.loadURL(url.toString());
		}
		return window.loadFile(rendererEntry, { query });
	}
};
//#endregion
//#region electron/main/app/applicationMenu.ts
/**
* macOS 原生应用菜单与程序坞菜单。
* 菜单动作统一交给窗口管理器转发，避免菜单层直接依赖渲染进程状态。
*/
var APPLICATION_NAME = "桌面工作台";
function configureMacOSApplicationMenus(windowManager) {
	if (process.platform !== "darwin") return;
	const dispatch = (action) => {
		windowManager.dispatchApplicationMenuAction(action);
	};
	const template = [
		{
			label: APPLICATION_NAME,
			submenu: [
				{
					role: "about",
					label: `关于${APPLICATION_NAME}`
				},
				{ type: "separator" },
				{
					label: "设置…",
					accelerator: "Command+,",
					click: () => dispatch("show-settings")
				},
				{ type: "separator" },
				{ role: "services" },
				{ type: "separator" },
				{
					role: "hide",
					label: `隐藏${APPLICATION_NAME}`
				},
				{
					role: "hideOthers",
					label: "隐藏其他应用"
				},
				{
					role: "unhide",
					label: "全部显示"
				},
				{ type: "separator" },
				{
					role: "quit",
					label: `退出${APPLICATION_NAME}`
				}
			]
		},
		{
			label: "文件",
			submenu: [
				{
					label: "新建笔记",
					accelerator: "Command+N",
					click: () => dispatch("create-item")
				},
				{
					label: "显示今天",
					accelerator: "Command+1",
					click: () => dispatch("show-today")
				},
				{ type: "separator" },
				{
					role: "close",
					label: "关闭窗口"
				}
			]
		},
		{
			role: "editMenu",
			label: "编辑"
		},
		{
			role: "windowMenu",
			label: "窗口"
		}
	];
	app.setAboutPanelOptions({
		applicationName: APPLICATION_NAME,
		applicationVersion: app.getVersion(),
		version: app.getVersion(),
		copyright: "© 2026 Desktop Workspace"
	});
	Menu.setApplicationMenu(Menu.buildFromTemplate(template));
	app.dock?.setMenu(Menu.buildFromTemplate([
		{
			label: "显示工作台",
			click: () => dispatch("show-today")
		},
		{
			label: "新建笔记",
			click: () => dispatch("create-item")
		},
		{
			label: "快速记录",
			click: () => windowManager.openQuickCapture()
		},
		{ type: "separator" },
		{
			label: "设置…",
			click: () => dispatch("show-settings")
		}
	]));
}
//#endregion
//#region electron/main/app/tray.ts
/**
* 系统托盘入口。
* 托盘只负责平台动作分发，业务规则仍由各领域服务负责。
*/
function createTray(windowManager, quitApplication) {
	const trayIcon = nativeImage.createFromPath(resolveTrayIconPath());
	if (process.platform === "darwin") trayIcon.setTemplateImage(true);
	const tray = new Tray(trayIcon);
	tray.setToolTip("桌面工作台");
	tray.setContextMenu(Menu.buildFromTemplate([
		{
			label: "显示工作台",
			click: () => windowManager.showMainWindow()
		},
		{
			label: "快速记录",
			click: () => windowManager.openQuickCapture()
		},
		{
			label: "今日事项",
			click: () => windowManager.dispatchApplicationMenuAction("show-today")
		},
		{
			label: "设置…",
			click: () => windowManager.dispatchApplicationMenuAction("show-settings")
		},
		{ type: "separator" },
		{
			label: "退出桌面工作台",
			click: quitApplication
		}
	]));
	if (process.platform !== "darwin") tray.on("click", () => windowManager.showMainWindow());
	return tray;
}
//#endregion
//#region electron/main/app/startDesktopApplication.ts
/**
* Electron 应用启动编排。
* 在业务窗口创建前完成单实例、数据库迁移和系统入口的初始化。
*/
var DEFAULT_QUICK_CAPTURE_SHORTCUT = process.platform === "darwin" ? "Command+Option+Space" : "Control+Alt+Space";
var WINDOWS_APP_USER_MODEL_ID = "com.desktop.workspace";
/** 保持托盘实例的强引用，避免被垃圾回收后从系统通知区域消失。 */
var tray;
function startDesktopApplication() {
	if (!app.requestSingleInstanceLock()) {
		app.quit();
		return;
	}
	if (process.platform === "win32") app.setAppUserModelId(WINDOWS_APP_USER_MODEL_ID);
	const userDataPath = app.getPath("userData");
	const logger = new LocalLogger(userDataPath);
	logger.initialize();
	const database = new SqliteDatabase(logger);
	let automaticBackupScheduler;
	let reminderScheduler;
	let settingsService;
	let windowManager;
	let isQuitting = false;
	const handleUncaughtException = (error) => {
		logger.error("application.uncaught-exception", error);
	};
	const handleUnhandledRejection = (reason) => {
		logger.error("application.unhandled-rejection", reason);
	};
	process.on("uncaughtExceptionMonitor", handleUncaughtException);
	process.on("unhandledRejection", handleUnhandledRejection);
	app.on("second-instance", () => windowManager?.showMainWindow());
	app.whenReady().then(async () => {
		try {
			await database.initialize(userDataPath);
			logger.info("database.initialized", { schemaVersion: database.getHealth().schemaVersion });
		} catch (error) {
			logger.error("database.initialization.failed", error);
			dialog.showErrorBox("本地数据库启动失败", "无法完成本地数据迁移，应用未进入读写模式。请保留数据目录并导出日志后联系维护者。");
			app.quit();
			return;
		}
		const connection = database.getConnection();
		const itemService = new ItemService(new ItemRepository(connection));
		const reminderService = new ReminderService(new ReminderRepository(connection));
		const stickyWindowService = new StickyWindowService(new StickyWindowRepository(connection));
		settingsService = new ApplicationSettingsService(new SettingRepository(connection), DEFAULT_QUICK_CAPTURE_SHORTCUT, () => windowManager?.toggleQuickCapture(), logger, process.platform !== "darwin");
		windowManager = new WindowManager(settingsService, stickyWindowService, () => app.quit());
		windowManager.registerDisplayListeners();
		configureMacOSApplicationMenus(windowManager);
		settingsService.initializeShortcut();
		reminderScheduler = new ReminderScheduler(reminderService, createReminderNotifier(reminderService, () => reminderScheduler, windowManager, settingsService), () => settingsService?.getApplicationSettings().missedReminderPolicy ?? "last-24-hours", logger);
		const getSettingsSnapshot = () => ({
			settings: settingsService?.getApplicationSettings() ?? {
				theme: "system",
				quickCaptureShortcut: DEFAULT_QUICK_CAPTURE_SHORTCUT,
				closeBehavior: "tray",
				confirmBeforeClose: process.platform !== "darwin",
				notificationSound: true,
				missedReminderPolicy: "last-24-hours",
				automaticBackupEnabled: false,
				automaticBackupFrequency: null,
				automaticBackupRetention: null
			},
			shortcut: settingsService?.getShortcutStatus() ?? {
				accelerator: DEFAULT_QUICK_CAPTURE_SHORTCUT,
				registered: false,
				errorMessage: "全局快捷键尚未初始化。"
			},
			notificationAvailable: Notification.isSupported(),
			applicationVersion: app.getVersion(),
			databasePath: database.getHealth().path
		});
		const databaseHealth = database.getHealth();
		const dataSafetyService = new DataSafetyService(connection, databaseHealth.path, userDataPath, app.getVersion(), databaseHealth.schemaVersion, logger);
		automaticBackupScheduler = new AutomaticBackupScheduler(dataSafetyService, settingsService, logger);
		registerIpcHandlers({
			database,
			automaticBackupScheduler,
			itemService,
			reminderService,
			reminderScheduler,
			settingsService,
			stickyWindowService,
			windowManager,
			getSettingsSnapshot
		});
		registerDataSafetyIpcHandlers({
			dataSafetyService,
			logger,
			applicationVersion: app.getVersion(),
			schemaVersion: databaseHealth.schemaVersion,
			onRestored: () => {
				if (!reminderScheduler || !windowManager) return;
				reminderScheduler.stop();
				settingsService?.initializeShortcut();
				windowManager.synchronizeAfterDataRestore(getSettingsSnapshot());
				reminderScheduler.start();
				automaticBackupScheduler?.refresh();
			}
		});
		reminderScheduler.start();
		tray = createTray(windowManager, () => app.quit());
		automaticBackupScheduler.start();
		windowManager.createMainWindow();
		windowManager.restoreStickyWindows();
	});
	app.on("before-quit", () => {
		isQuitting = true;
		windowManager?.setQuitting();
		reminderScheduler?.stop();
		automaticBackupScheduler?.stop();
		logger.info("application.stopping");
	});
	app.on("will-quit", () => {
		tray?.destroy();
		tray = void 0;
		settingsService?.dispose();
		windowManager?.dispose();
		database.close();
		process.removeListener("uncaughtExceptionMonitor", handleUncaughtException);
		process.removeListener("unhandledRejection", handleUnhandledRejection);
	});
	app.on("window-all-closed", (event) => {
		if (!isQuitting) event.preventDefault();
	});
	app.on("activate", () => windowManager?.showMainWindow());
}
//#endregion
//#region electron/main.ts
/** Electron 主进程入口。 */
startDesktopApplication();
//#endregion
export {};
